export async function seed(tx, actor, workspace) {
  const suppliers = [];
  for (const name of ["Circuit House", "Nova Systems", "Pixel Supply"]) {
    const result = await tx.query(
      "INSERT INTO suppliers(name,email,workspace_id) VALUES($1,$2,$3) RETURNING id",
      [name, name.replace(" ", "").toLowerCase() + "@example.com", workspace],
    );
    suppliers.push(result.rows[0].id);
  }
  const products = [];
  for (const [i, [name, sku, price, stock, minimum]] of [
    ["Wireless mouse", "WM-201", 899, 4, 8],
    ["USB-C hub", "HC-104", 1799, 0, 5],
    ["Mechanical keyboard", "KB-310", 3499, 18, 6],
    ["Laptop stand", "LS-110", 1299, 6, 6],
    ["Studio headphones", "HP-820", 4999, 21, 8],
    ["Webcam HD", "WC-230", 2699, 13, 5],
    ["Braided USB cable", "CB-119", 449, 52, 12],
    ["Portable SSD", "SD-500", 5999, 15, 4],
  ].entries()) {
    const result = await tx.query(
      "INSERT INTO products(name,sku,price,stock,minimum,supplier,workspace_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
      [name, sku, price * 100, stock, minimum, suppliers[i % 3], workspace],
    );
    products.push(result.rows[0]);
  }
  // Stock above represents the closing balance after the fictional sales.
  for (let i = 0; i < 14; i++) {
    const p = products[i % 8];
    await tx.query(
      "INSERT INTO sales(product,qty,price,actor,created,request_id,workspace_id) VALUES($1,$2,$3,$4,now()-$5::int*interval '1 day',gen_random_uuid(),$6)",
      [p.id, [4, 2, 3, 1, 2, 4, 1][i % 7], p.price, actor, i % 7, workspace],
    );
  }
  for (const p of products.slice(0, 2))
    await tx.query(
      "INSERT INTO orders(product,supplier,qty,workspace_id) VALUES($1,$2,20,$3)",
      [p.id, p.supplier, workspace],
    );
  await tx.query(
    "INSERT INTO activity(actor,workspace_id,detail) VALUES($1,$2,'Loaded sample inventory and sales')",
    [actor, workspace],
  );
}
