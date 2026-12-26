import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { appFor } from "./api.js";
import { connect } from "./db.js";
import { randomUUID } from "node:crypto";
import pg from "pg";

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
    email: "admin@example.com",
    password: "testing-only-123",
  };
  const setup = await api
    .post("/api/setup")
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
  await t.test("only one admin and protected dashboard", async () => {
    await api.post("/api/setup").send(credentials).expect(409);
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
  await db.close();
});

test("hosted setup protects the first administrator", async (t) => {
  const db = await connect(null, "memory://");
  t.after(() => db.close());
  const setupKey = randomUUID();
  const api = request(appFor(db, randomUUID(), setupKey));
  const admin = {name:"Test", email:"demo@example.com", password:randomUUID()};
  await api.get("/healthz").expect(200);
  await api.get("/api/setup").expect(200, {ready:false, protectedSetup:true});
  await api.post("/api/setup").send(admin).expect(403);
  await api.post("/api/setup").send({...admin,setupKey:"wrong"}).expect(403);
  await api.post("/api/setup").send({...admin,setupKey}).expect(201);
  await api.post("/api/setup").send({...admin,setupKey}).expect(409);
  await api.post("/api/login").send(admin).expect(200);
});
