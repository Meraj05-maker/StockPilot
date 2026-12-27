import { randomBytes, createHash } from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { seed } from "../../database/seed.js";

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
const digest = (value) => createHash("sha256").update(value).digest("hex");
const recoveryCode = () => randomBytes(20).toString("hex");
async function hashPassword(password) {
  check(
    typeof password === "string" &&
      password.length >= 10 &&
      Buffer.byteLength(password) <= 72,
    "Use 10–72 bytes with at least 10 characters",
  );
  return bcrypt.hash(password, 11);
}
async function account(tx, data, role, workspace, code) {
  return one(
    tx,
    "INSERT INTO users(name,email,password_hash,role,workspace_id,recovery_hash) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,name,email,role",
    [
      str(data.name),
      email(data.email),
      await hashPassword(data.password),
      role,
      workspace,
      code ? digest(code) : null,
    ],
  );
}
export function appFor(db, secret) {
  const app = express();
  if (process.env.RENDER) app.set("trust proxy", 1);
  app.get("/healthz", (req, res) => res.sendStatus(200));
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use(
    ["/api/signup", "/api/login", "/api/reset", "/api/recovery"],
    rateLimit({
      windowMs: 60000,
      limit: 30,
      message: { error: "Wait a minute before retrying" },
    }),
  );
  const session = (user) => ({
    token: jwt.sign(
      { sub: String(user.id), version: user.session_version ?? 1 },
      secret,
      { expiresIn: "8h" },
    ),
  });
  app.post(
    "/api/signup",
    rateLimit({
      windowMs: 600000,
      limit: 5,
      message: { error: "Try again in ten minutes" },
    }),
    async (req, res) => {
      const data = req.body || {};
      const code = recoveryCode();
      const user = await db.transaction(async (tx) => {
        const workspace = await one(
          tx,
          "INSERT INTO workspaces(name) VALUES($1) RETURNING id",
          [str(data.business)],
        );
        const admin = await account(tx, data, "Admin", workspace.id, code);
        if (data.sample === true) await seed(tx, admin.id, workspace.id);
        return admin;
      });
      res.status(201).json({ ...session(user), code });
    },
  );
  app.post("/api/reset", async (req, res) => {
    const b = req.body || {};
    const code = recoveryCode();
    const user = await one(
      db,
      `UPDATE users SET password_hash=$1,recovery_hash=$2,session_version=session_version+1
      WHERE email=$3 AND recovery_hash=$4 RETURNING id,session_version`,
      [
        await hashPassword(b.password),
        digest(code),
        email(b.email),
        digest(str(b.code).toLowerCase()),
      ],
    );
    check(user, "Check the email and recovery code", 400);
    res.json({ ...session(user), code });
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
      "SELECT u.id,u.name,u.email,u.role,u.workspace_id,w.name AS business FROM users u JOIN workspaces w ON w.id=u.workspace_id WHERE u.id=$1 AND u.session_version=$2",
      [token.sub, token.version ?? 0],
    );
    check(req.user, "Invalid account", 401);
    next();
  });
  app.post("/api/recovery", async (req, res) => {
    const code = recoveryCode();
    const u = await one(
      db,
      "SELECT password_hash,session_version FROM users WHERE id=$1",
      [req.user.id],
    );
    check(
      typeof req.body?.password === "string" &&
        (await bcrypt.compare(req.body.password, u.password_hash)),
      "Incorrect password",
      400,
    );
    check(
      await one(
        db,
        "UPDATE users SET recovery_hash=$1 WHERE id=$2 AND session_version=$3 RETURNING id",
        [digest(code), req.user.id, u.session_version],
      ),
      "Please sign in again",
      401,
    );
    res.json({ code });
  });
  app.get("/api/dashboard", async (req, res) => {
    const data = { user: req.user };
    const queries = {
      products:
        "SELECT p.*,s.name AS vendor FROM products p JOIN suppliers s ON s.id=p.supplier WHERE p.workspace_id=$1 AND active ORDER BY stock<=minimum DESC,stock,p.id",
      suppliers: "SELECT * FROM suppliers WHERE workspace_id=$1 ORDER BY name",
      orders:
        "SELECT o.*,p.name,s.name AS vendor FROM orders o JOIN products p ON p.id=o.product JOIN suppliers s ON s.id=o.supplier WHERE o.workspace_id=$1 ORDER BY received IS NULL DESC,o.id DESC",
      sales:
        "SELECT s.*,p.name,u.name AS agent FROM sales s JOIN products p ON p.id=s.product JOIN users u ON u.id=s.actor WHERE s.workspace_id=$1 ORDER BY s.created DESC",
      activity:
        "SELECT a.*,u.name FROM activity a JOIN users u ON u.id=a.actor WHERE a.workspace_id=$1 ORDER BY a.id DESC LIMIT 100",
    };
    if (req.user.role === "Admin")
      queries.team =
        "SELECT id,name,email,role FROM users WHERE workspace_id=$1 ORDER BY id";
    for (const [key, sql] of Object.entries(queries))
      data[key] = (await db.query(sql, [req.user.workspace_id])).rows;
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
        // The workspace comes only from the verified user's database record.
        const workspace = req.user.workspace_id;
        const query = (sql, ...args) =>
          one(tx, sql.replaceAll(":workspace", "$" + (args.length + 1)), [
            ...args,
            workspace,
          ]);
        const log = (detail) =>
          query(
            "INSERT INTO activity(actor,detail,workspace_id) VALUES($1,$2,:workspace)",
            req.user.id,
            detail,
          );
        return execute({
          tx,
          workspace,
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
  action("post", "team", async ({ tx, workspace, b, log }) => {
    const user = await account(tx, b, "Staff", workspace);
    await log("Created staff account for " + user.name);
    return user;
  });
  action("post", "suppliers", async ({ query, b, log }) => {
    const row = await query(
      "INSERT INTO suppliers(name,email,workspace_id) VALUES($1,$2,:workspace) RETURNING *",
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
      "INSERT INTO products(name,supplier,price,minimum,sku,stock,workspace_id) VALUES($1,$2,$3,$4,$5,$6,:workspace) RETURNING *",
      ...fields(b),
      str(b.sku, 25).toUpperCase(),
      number(b.stock, 0),
    );
    await log("Added " + row.sku + " with " + row.stock + " units");
    return row;
  });
  action("patch", "products/:id", async ({ query, b, id, log }) => {
    const row = await query(
      "UPDATE products SET name=$1,supplier=$2,price=$3,minimum=$4 WHERE workspace_id=:workspace AND id=$5 AND active RETURNING *",
      ...fields(b),
      id,
    );
    check(row, "Product unavailable", 404);
    await log("Updated " + row.sku);
    return row;
  });
  action("delete", "products/:id", async ({ query, id, log }) => {
    const p = await query(
      "SELECT * FROM products WHERE workspace_id=:workspace AND id=$1 AND active FOR UPDATE",
      id,
    );
    check(
      p &&
        !p.stock &&
        !(await query(
          "SELECT id FROM orders WHERE workspace_id=:workspace AND product=$1 AND received IS NULL",
          id,
        )),
      "Only empty products without pending orders can be archived",
      409,
    );
    await query(
      "UPDATE products SET active=false WHERE workspace_id=:workspace AND id=$1",
      id,
    );
    await log("Archived " + p.sku);
    return { id };
  });
  action("post", "orders", async ({ query, b, log }) => {
    const p = await query(
      "SELECT * FROM products WHERE workspace_id=:workspace AND id=$1 AND active FOR UPDATE",
      number(b.product),
    );
    check(p, "Product unavailable", 404);
    const row = await query(
      "INSERT INTO orders(product,supplier,qty,workspace_id) VALUES($1,$2,$3,:workspace) RETURNING *",
      p.id,
      p.supplier,
      number(b.qty),
    );
    await log("Ordered " + row.qty + " × " + p.sku);
    return row;
  });
  action("post", "orders/:id/receive", async ({ query, id, log }) => {
    const row = await query(
      "UPDATE orders SET received=now() WHERE workspace_id=:workspace AND id=$1 AND received IS NULL RETURNING *",
      id,
    );
    check(row, "Order already received or missing", 409);
    const p = await query(
      "UPDATE products SET stock=stock+$1 WHERE workspace_id=:workspace AND id=$2 RETURNING sku",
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
      "UPDATE products SET stock=stock-$1 WHERE workspace_id=:workspace AND id=$2 AND active AND stock>=$1 RETURNING *",
      qty,
      number(b.product),
    );
    check(p, "Insufficient stock or inactive product", 409);
    const row = await query(
      "INSERT INTO sales(product,qty,price,actor,request_id,workspace_id) VALUES($1,$2,$3,$4,$5,:workspace) RETURNING *",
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
    res.status(e.status || 500).json({
      error: e.type
        ? "Invalid request body"
        : e.status
          ? e.message
          : "Server error",
    });
  });
  return app;
}
