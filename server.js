import { randomBytes } from "node:crypto";
import { connect } from "./db.js";
import { appFor } from "./api.js";
const {
  DATABASE_URL, SETUP_KEY,
  JWT_SECRET,
  PORT = 3000,
  HOST = "127.0.0.1",
} = process.env;
const hosted = process.env.NODE_ENV === "production" || !!process.env.RENDER ||
  !["127.0.0.1", "localhost", "::1"].includes(HOST);
if (hosted) {
  if (!DATABASE_URL || !JWT_SECRET || !SETUP_KEY || SETUP_KEY.length < 32 || SETUP_KEY === JWT_SECRET)
    throw Error("Hosted mode needs DATABASE_URL and separate JWT_SECRET and SETUP_KEY of at least 32 characters");
  const url = new URL(DATABASE_URL);
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      !["require", "verify-full"].includes(url.searchParams.get("sslmode")))
    throw Error("Use a PostgreSQL URL with sslmode=require or verify-full");
}
if (JWT_SECRET && JWT_SECRET.length < 32)
  throw Error("Choose a longer JWT_SECRET");
const db = await connect(DATABASE_URL);
const app = appFor(db, JWT_SECRET || randomBytes(48), SETUP_KEY);
const server = app.listen(Number(PORT), HOST, () =>
  console.log("StockPilot at http://" + HOST + ":" + PORT),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(async () => {
      await db.close();
      process.exit();
    }),
  );
