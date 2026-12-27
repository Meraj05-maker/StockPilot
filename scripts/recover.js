// Offline operator command. Run privately with DB access after upgrading StockPilot.
import { createHash, randomBytes } from "node:crypto";
import { connect } from "../server/config/db.js";
import { createInterface } from "node:readline/promises";
const prompt = createInterface({
  input: process.stdin,
  output: process.stdout,
});
const address = (await prompt.question("Verified account email: "))
  .trim()
  .toLowerCase();
prompt.close();
if (!address) throw Error("Email required");
const db = await connect(process.env.DATABASE_URL);
try {
  const code = randomBytes(20).toString("hex");
  const result = await db.query(
    "UPDATE users SET recovery_hash=$1,session_version=session_version+1 WHERE email=$2 RETURNING id",
    [createHash("sha256").update(code).digest("hex"), address],
  );
  if (!result.rows.length)
    throw Error(
      "Account missing from this database. Check your .env and email.",
    );
  console.log(
    "Old sessions invalidated. Private single-use code for Forgot password?",
  );
  console.log(code);
} finally {
  await db.close();
}
