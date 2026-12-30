import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import { seed } from "../../database/seed.js";
import { one } from "../config/query.js";
import { check, email, str } from "../validation.js";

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
export async function account(tx, data, role, workspace, code) {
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

// Register public account routes first. The remaining API routes require a session.
export function registerAuth(app, db, secret) {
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
}
