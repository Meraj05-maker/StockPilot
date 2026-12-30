import express from "express";
import { registerAuth } from "./auth.js";
import { registerDashboard } from "./dashboard.js";
import { registerInventory } from "./inventory.js";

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

  registerAuth(app, db, secret);
  registerDashboard(app, db);
  registerInventory(app, db);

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
