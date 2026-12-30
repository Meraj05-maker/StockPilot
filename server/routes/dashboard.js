export function registerDashboard(app, db) {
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
}
