import { account } from "./auth.js";
import { one } from "../config/query.js";
import { check, email, number, str } from "../validation.js";

export function registerInventory(app, db) {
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
}
