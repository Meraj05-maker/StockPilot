import express from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { seed } from "./seed.js";

function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
function str(value, max = 80) {
  check(
    typeof value === "string" && value.trim() && value.trim().length <= max,
    "Check required fields and length",
  );
  return value.trim();
}
function email(value) {
  const result = str(value, 160).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result), "Enter a valid email");
  return result;
}
function number(value, min = 1, max = 1000000) {
  const n = Number(value);
  check(
    ["string", "number"].includes(typeof value) &&
      String(value).trim() &&
      Number.isInteger(n) &&
      n >= min &&
      n <= max,
    "Enter a whole number from " + min + " to " + max,
  );
  return n;
}
const one = async (db, sql, params = []) =>
  (await db.query(sql, params)).rows[0];
async function account(tx, data, role) {
  const password = data.password;
  check(
    typeof password === "string" &&
      password.length >= 10 &&
      Buffer.byteLength(password) <= 72,
    "Use 10–72 bytes with at least 10 characters",
  );
  return one(
    tx,
    "INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,name,email,role",
    [str(data.name), email(data.email), await bcrypt.hash(password, 11), role],
  );
}
export function appFor(db, secret, setupKey) {
  const app = express();
  if (process.env.RENDER) app.set("trust proxy", 1);
  app.get("/healthz", (req, res) => res.sendStatus(200));
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  const exists = async () =>
    !!(await one(db, "SELECT id FROM users WHERE role='Admin'"));
  app.get("/api/setup", async (req, res) =>
    res.json({ ready: await exists(), protectedSetup: Boolean(setupKey) }),
  );
  app.use(
    ["/api/setup", "/api/login"],
    rateLimit({
      windowMs: 60000,
      limit: 30,
      message: { error: "Wait a minute before retrying" },
    }),
  );
  const session = (user) => ({
    token: jwt.sign({ sub: String(user.id) }, secret, { expiresIn: "8h" }),
  });
  app.post("/api/setup", async (req, res) => {
    check(!(await exists()), "Already configured", 409);
    check(!setupKey || req.body?.setupKey === setupKey, "Invalid workspace setup key", 403);
    const user = await db.transaction(async (tx) => {
      const admin = await account(tx, req.body, "Admin");
      if (req.body.sample === true) await seed(tx, admin.id);
      return admin;
    });
    res.status(201).json(session(user));
  });
  app.post("/api/login", async (req, res) => {
    const user = await one(db, "SELECT * FROM users WHERE email=$1", [
      email(req.body.email),
    ]);
    check(
      user &&
        typeof req.body.password === "string" &&
        (await bcrypt.compare(req.body.password, user.password_hash)),
      "Invalid login",
      401,
    );
    res.json(session(user));
  });
  app.use("/api", async (req, res, next) => {
    let token;
    try {
      token = jwt.verify(req.headers.authorization?.split(" ")[1], secret, {
        algorithms: ["HS256"],
      });
    } catch {
      return res.status(401).json({ error: "Please sign in again" });
    }
    req.user = await one(
      db,
      "SELECT id,name,email,role FROM users WHERE id=$1",
      [token.sub],
    );
    check(req.user, "Invalid account", 401);
    next();
  });
  app.get("/api/dashboard", async (req, res) => {
    const data = { user: req.user };
    const queries = {
      products:
        "SELECT p.*,s.name AS vendor FROM products p JOIN suppliers s ON s.id=p.supplier WHERE active ORDER BY stock<=minimum DESC,stock,p.id",
      suppliers: "SELECT * FROM suppliers ORDER BY name",
      orders:
        "SELECT o.*,p.name,s.name AS vendor FROM orders o JOIN products p ON p.id=o.product JOIN suppliers s ON s.id=o.supplier ORDER BY received IS NULL DESC,o.id DESC",
      sales:
        "SELECT s.*,p.name,u.name AS agent FROM sales s JOIN products p ON p.id=s.product JOIN users u ON u.id=s.actor ORDER BY s.created DESC",
      activity:
        "SELECT a.*,u.name FROM activity a JOIN users u ON u.id=a.actor ORDER BY a.id DESC LIMIT 100",
    };
    if (req.user.role === "Admin")
      queries.team = "SELECT id,name,email,role FROM users ORDER BY id";
    for (const [key, sql] of Object.entries(queries))
      data[key] = (await db.query(sql)).rows;
    res.json(data);
  });
  function action(method, path, execute) {
    app[method]("/api/" + path, async (req, res) => {
      check(
        path === "sales" || req.user.role === "Admin",
        "Admin access required",
        403,
      );
      const result = await db.transaction(async (tx) => {
        const query = (sql, ...args) => one(tx, sql, args);
        const log = (detail) =>
          query(
            "INSERT INTO activity(actor,detail) VALUES($1,$2)",
            req.user.id,
            detail,
          );
        return execute({
          tx,
          query,
          log,
          b: req.body || {},
          id: req.params.id ? number(req.params.id) : null,
          user: req.user,
        });
      });
      res.json(result);
    });
  }
  action("post", "team", async ({ tx, b, log }) => {
    const user = await account(tx, b, "Staff");
    await log("Created staff account for " + user.name);
    return user;
  });
  action("post", "suppliers", async ({ query, b, log }) => {
    const row = await query(
      "INSERT INTO suppliers(name,email) VALUES($1,$2) RETURNING *",
      str(b.name),
      email(b.email),
    );
    await log("Added supplier " + row.name);
    return row;
  });
  function fields(b) {
    check(
      /^\d{1,7}(\.\d{1,2})?$/.test(String(b.price)),
      "Enter a positive price with up to two decimals",
    );
    return [
      str(b.name),
      number(b.supplier),
      number(Math.round(Number(b.price) * 100), 1, 999999999),
      number(b.minimum, 0),
    ];
  }
  action("post", "products", async ({ query, b, log }) => {
    const row = await query(
      "INSERT INTO products(name,supplier,price,minimum,sku,stock) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
      ...fields(b),
      str(b.sku, 25).toUpperCase(),
      number(b.stock, 0),
    );
    await log("Added " + row.sku + " with " + row.stock + " units");
    return row;
  });
  action("patch", "products/:id", async ({ query, b, id, log }) => {
    const row = await query(
      "UPDATE products SET name=$1,supplier=$2,price=$3,minimum=$4 WHERE id=$5 AND active RETURNING *",
      ...fields(b),
      id,
    );
    check(row, "Product unavailable", 404);
    await log("Updated " + row.sku);
    return row;
  });
  action("delete", "products/:id", async ({ query, id, log }) => {
    const p = await query(
      "SELECT * FROM products WHERE id=$1 AND active FOR UPDATE",
      id,
    );
    check(
      p &&
        !p.stock &&
        !(await query(
          "SELECT id FROM orders WHERE product=$1 AND received IS NULL",
          id,
        )),
      "Only empty products without pending orders can be archived",
      409,
    );
    await query("UPDATE products SET active=false WHERE id=$1", id);
    await log("Archived " + p.sku);
    return { id };
  });
  action("post", "orders", async ({ query, b, log }) => {
    const p = await query(
      "SELECT * FROM products WHERE id=$1 AND active FOR UPDATE",
      number(b.product),
    );
    check(p, "Product unavailable", 404);
    const row = await query(
      "INSERT INTO orders(product,supplier,qty) VALUES($1,$2,$3) RETURNING *",
      p.id,
      p.supplier,
      number(b.qty),
    );
    await log("Ordered " + row.qty + " × " + p.sku);
    return row;
  });
  action("post", "orders/:id/receive", async ({ query, id, log }) => {
    const row = await query(
      "UPDATE orders SET received=now() WHERE id=$1 AND received IS NULL RETURNING *",
      id,
    );
    check(row, "Order already received or missing", 409);
    const p = await query(
      "UPDATE products SET stock=stock+$1 WHERE id=$2 RETURNING sku",
      row.qty,
      row.product,
    );
    await log("Received " + row.qty + " × " + p.sku + " on PO-" + id);
    return row;
  });
  action("post", "sales", async ({ query, b, user, log }) => {
    const qty = number(b.qty);
    check(
      /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(b.requestId),
      "Invalid sale reference",
    );
    const p = await query(
      "UPDATE products SET stock=stock-$1 WHERE id=$2 AND active AND stock>=$1 RETURNING *",
      qty,
      number(b.product),
    );
    check(p, "Insufficient stock or inactive product", 409);
    const row = await query(
      "INSERT INTO sales(product,qty,price,actor,request_id) VALUES($1,$2,$3,$4,$5) RETURNING *",
      p.id,
      qty,
      p.price,
      user.id,
      b.requestId,
    );
    await log("Sold " + qty + " × " + p.sku);
    return row;
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Unknown endpoint" }),
  );
  app.use(express.static("dist"));
  app.use((e, req, res, next) => {
    if (e.code === "23505")
      return res
        .status(409)
        .json({ error: "Duplicate entry. Check the existing records." });
    if (e.code === "23503")
      return res.status(400).json({ error: "Invalid reference" });
    if (!e.status) console.error(e);
    res
      .status(e.status || 500)
      .json({
        error: e.type
          ? "Invalid request body"
          : e.status
            ? e.message
            : "Server error",
      });
  });
  return app;
}
