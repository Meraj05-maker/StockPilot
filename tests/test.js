import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { appFor } from "../server/routes/api.js";
import { connect } from "../server/config/db.js";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import bcrypt from "bcryptjs";
import { status } from "../client/utils/format.js";

test("StockPilot API", async (t) => {
  // Use a disposable schema in a dedicated test database.
  const target = process.env.TEST_DATABASE_URL;
  const schema = "test_" + randomUUID().replaceAll("-", "");
  let url;
  if (target) {
    const client = new pg.Client({ connectionString: target });
    await client.connect();
    await client.query("CREATE SCHEMA " + schema);
    t.after(async () => {
      await client.query("DROP SCHEMA " + schema + " CASCADE");
      await client.end();
    });
    const parsed = new URL(target);
    parsed.searchParams.set("options", "-c search_path=" + schema);
    url = parsed.href;
  }
  const db = await connect(url, "memory://");
  const api = request(appFor(db, randomUUID()));
  const credentials = {
    name: "Demo",
    business: "Meraj Electronics",
    email: "admin@example.com",
    password: "testing-only-123",
  };
  const setup = await api
    .post("/api/signup")
    .send({ ...credentials, sample: true })
    .expect(201);
  const auth = "Bearer " + setup.body.token;
  const post = (path, data, token = auth) =>
    api
      .post("/api/" + path)
      .set("Authorization", token)
      .send(data);
  const dashboard = async () =>
    (await api.get("/api/dashboard").set("Authorization", auth).expect(200))
      .body;
  await t.test("sample mouse goes from low stock to restocked after a sale and receipt", async () => {
    const initial = await dashboard();
    const mouse = initial.products.find((product) => product.sku === "WM-201");
    const order = initial.orders.find((item) => item.product === mouse.id);
    const balance = async () =>
      (await dashboard()).products.find((product) => product.id === mouse.id);
    const sell = (qty) =>
      post("sales", { product: mouse.id, qty, requestId: randomUUID() });

    assert.equal(mouse.stock, 4);
    assert.equal(status(mouse), "Low stock");
    await sell(2).expect(200);
    assert.equal((await balance()).stock, 2);
    await sell(3).expect(409);
    assert.equal((await balance()).stock, 2);
    assert.equal((await dashboard()).sales.length, initial.sales.length + 1);

    await post("orders/" + order.id + "/receive", {}).expect(200);
    const restocked = await balance();
    assert.equal(restocked.stock, 22);
    assert.equal(status(restocked), "In stock");
  });

  const vendor = (await dashboard()).suppliers[0].id;
  const product = {
    name: "Mouse",
    sku: "M-1",
    supplier: vendor,
    price: "10.25",
    stock: 1,
    minimum: 2,
  };
  const p = (await post("products", product).expect(200)).body;
  const sale = () => ({ product: p.id, qty: 1, requestId: randomUUID() });
  const stock = async () =>
    (await dashboard()).products.find((x) => x.id === p.id).stock;
  await t.test("duplicate account and protected dashboard", async () => {
    await api.post("/api/signup").send(credentials).expect(409);
    await api.get("/api/dashboard").expect(401);
    await api
      .post("/api/login")
      .send({ ...credentials, password: "bad" })
      .expect(401);
  });
  await t.test("reject invalid quantity and duplicate SKU", async () => {
    await post("sales", { ...sale(), qty: -1 }).expect(400);
    await post("products", product).expect(409);
    assert.equal(await stock(), 1);
  });
  await t.test("two buyers compete for one unit", async () => {
    const attempts = await Promise.all([
      post("sales", sale()),
      post("sales", sale()),
    ]);
    assert.deepEqual(attempts.map((x) => x.status).sort(), [200, 409]);
    assert.equal(await stock(), 0);
  });
  await t.test("only one receipt can add stock", async () => {
    const order = await post("orders", { product: p.id, qty: 5 }).expect(200);
    await api
      .delete("/api/products/" + p.id)
      .set("Authorization", auth)
      .expect(409);
    const receive = () => post("orders/" + order.body.id + "/receive", {});
    const attempts = await Promise.all([receive(), receive()]);
    assert.deepEqual(attempts.map((x) => x.status).sort(), [200, 409]);
    assert.equal(await stock(), 5);
  });
  await t.test("duplicate sale rolls back stock deduction", async () => {
    const data = sale();
    await post("sales", data).expect(200);
    await post("sales", data).expect(409);
    assert.equal(await stock(), 4);
  });
  await t.test("staff can sell but cannot manage inventory", async () => {
    const staff = { ...credentials, email: "staff@example.com" };
    await post("team", staff).expect(200);
    const token =
      "Bearer " +
      (await api.post("/api/login").send(staff).expect(200)).body.token;
    await post("orders", { product: p.id, qty: 5 }, token).expect(403);
    await api
      .patch("/api/products/" + p.id)
      .set("Authorization", token)
      .send(product)
      .expect(403);
    await post("orders/1/receive", {}, token).expect(403);
    await post("sales", sale(), token).expect(200);
  });
  await t.test("price edits preserve past sale amounts", async () => {
    await api
      .patch("/api/products/" + p.id)
      .set("Authorization", auth)
      .send({ ...product, price: 30 })
      .expect(200);
    assert.equal(
      (await dashboard()).sales.find((s) => s.product === p.id).price,
      1025,
    );
  });
  await t.test(
    "a new admin gets a separate store with the same demo SKUs",
    async () => {
      const signup = await api
        .post("/api/signup")
        .send({
          ...credentials,
          email: "other@example.com",
          sample: true,
          business: "Store B",
        })
        .expect(201);
      const other = "Bearer " + signup.body.token;
      const data = (
        await api.get("/api/dashboard").set("Authorization", other).expect(200)
      ).body;
      assert.equal(data.team.length, 1);
      assert.equal(data.products.length, 8);
      assert.equal(data.activity.length, 1);
      assert.equal(data.sales.length, 14);
      assert.equal(data.orders.length, 2);
      assert.equal(data.suppliers.length, 3);
      assert.equal(data.user.business, "Store B");
      assert.ok(!data.products.some((x) => x.id === p.id));
      const before = await stock();
      await post("sales", sale(), other).expect(409);
      await post("orders", { product: p.id, qty: 10 }, other).expect(404);
      const originalOrder = (await dashboard()).orders.find((o) => !o.received);
      await post("orders/" + originalOrder.id + "/receive", {}, other).expect(
        409,
      );
      await api
        .patch("/api/products/" + p.id)
        .set("Authorization", other)
        .send({ ...product, supplier: data.suppliers[0].id })
        .expect(404);
      await api
        .delete("/api/products/" + p.id)
        .set("Authorization", other)
        .expect(409);
      await post("products", product, other).expect(400);
      assert.equal(await stock(), before);
      const fresh = {
        email: "other@example.com",
        password: randomUUID(),
        code: signup.body.code,
      };
      const reset = await api.post("/api/reset").send(fresh).expect(200);
      await api.get("/api/dashboard").set("Authorization", other).expect(401);
      await api.post("/api/reset").send(fresh).expect(400);
      await api.post("/api/login").send(fresh).expect(200);
      await post(
        "recovery",
        { password: fresh.password },
        "Bearer " + reset.body.token,
      ).expect(200);
    },
  );
  await db.close();
});

test("upgrade retains existing login and inventory on repeated startup", async () => {
  const path = mkdtempSync(join(tmpdir(), "stockpilot-"));
  const old = new PGlite(path);
  await old.exec(readFileSync(new URL("./legacy.sql", import.meta.url), "utf8"));
  const password = randomUUID();
  await old.query(
    "INSERT INTO users(name,email,password_hash,role) VALUES('Old','old@example.com',$1,'Admin')",
    [await bcrypt.hash(password, 10)],
  );
  await old.exec(
    "INSERT INTO suppliers(name,email) VALUES('Original','s@example.com'); INSERT INTO products(name,sku,supplier,price,minimum,stock) VALUES('Laptop','L1',1,12300,3,7)",
  );
  await old.close();
  const first = await connect(null, path);
  await first.close();
  const db = await connect(null, path);
  try {
    const api = request(appFor(db, randomUUID()));
    const login = await api
      .post("/api/login")
      .send({ email: "old@example.com", password })
      .expect(200);
    const data = (
      await api
        .get("/api/dashboard")
        .set("Authorization", "Bearer " + login.body.token)
        .expect(200)
    ).body;
    assert.equal(data.products[0].stock, 7);
    const fresh = await api
      .post("/api/signup")
      .send({
        name: "Test",
        business: "Second",
        email: "fresh@example.com",
        password,
      })
      .expect(201);
    const other = (
      await api
        .get("/api/dashboard")
        .set("Authorization", "Bearer " + fresh.body.token)
        .expect(200)
    ).body;
    assert.equal(other.products.length, 0);
  } finally {
    await db.close();
    rmSync(path, { recursive: true, force: true });
  }
});
