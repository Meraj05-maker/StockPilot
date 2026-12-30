import React, { useState } from "react";
import { Download, Search } from "lucide-react";
import { date, money, status } from "../utils/format.js";
import { exportCSV } from "../utils/exportCSV.js";

export function Records({ data, page, open, admin }) {
  const [q, search] = useState("");
  const [filter, setFilter] = useState("");
  const home = page === "Overview";
  const options =
    page === "Inventory"
      ? ["In stock", "Low stock", "Out of stock"]
      : page === "Purchases"
        ? ["Pending", "Received"]
        : [];
  const pending = (id) =>
    data.orders.some((o) => o.product === id && !o.received);
  const configs = {
    Overview: [
      "products",
      ["Product", "SKU", "In stock", "Threshold", "Status"],
      (p) => [p.name, p.sku, p.stock, p.minimum, status(p)],
    ],
    Inventory: [
      "products",
      ["Product", "SKU", "Supplier", "Price", "Units", "Threshold", "Status"],
      (p) => [
        p.name,
        p.sku,
        p.vendor,
        money(p.price),
        p.stock,
        p.minimum,
        status(p),
      ],
    ],
    Sales: [
      "sales",
      ["Sale", "Product", "Units", "Unit price", "Total", "Sold by", "Date"],
      (s) => [
        "S-" + s.id,
        s.name,
        s.qty,
        money(s.price),
        money(s.price * s.qty),
        s.agent,
        date(s.created),
      ],
    ],
    Purchases: [
      "orders",
      ["Order", "Product", "Supplier", "Units", "Ordered", "Status"],
      (o) => [
        "PO-" + o.id,
        o.name,
        o.vendor,
        o.qty,
        date(o.created),
        o.received ? "Received" : "Pending",
      ],
    ],
    Suppliers: [
      "suppliers",
      ["Supplier", "Email", "Active products"],
      (s) => [
        s.name,
        s.email,
        data.products.filter((p) => p.supplier === s.id).length,
      ],
    ],
    Team: ["team", ["Name", "Email", "Role"], (u) => [u.name, u.email, u.role]],
    Activity: [
      "activity",
      ["Action", "User", "Date"],
      (a) => [a.detail, a.name, date(a.created)],
    ],
  };
  const [key, headers, format] = configs[page];
  const rows = data[key]
    .filter((r) => !home || r.stock <= r.minimum)
    .filter((r) => !filter || format(r).at(-1) === filter)
    .filter((r) => format(r).join(" ").toLowerCase().includes(q.toLowerCase()));
  const controls =
    admin && ["Overview", "Inventory", "Purchases"].includes(page);
  return (
    <div className="panel records">
      {!home && (
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              aria-label="Search records"
              placeholder={"Search " + page.toLowerCase()}
              className="search-field"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          {!!options.length && (
            <select
              className="status-select"
              aria-label="Filter status"
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {options.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
          <button
            className="secondary"
            disabled={!rows.length}
            onClick={() =>
              exportCSV(
                page,
                rows.map((r) =>
                  Object.fromEntries(format(r).map((v, i) => [headers[i], v])),
                ),
              )
            }
          >
            <Download size={16} /> Export CSV
          </button>
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
              {controls && <th>Action</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                {format(r).map((value, i) => (
                  <td key={i}>
                    {headers[i] === "Status" ? (
                      <span className={"badge " + value.split(" ")[0]}>
                        {value}
                      </span>
                    ) : (
                      value
                    )}
                  </td>
                ))}
                {controls && (
                  <td>
                    <div className="row-actions">
                      {home &&
                        (pending(r.id) ? (
                          "On order"
                        ) : (
                          <button
                            className="link"
                            onClick={() => open("Purchases", r)}
                          >
                            Reorder
                          </button>
                        ))}
                      {page === "Inventory" && (
                        <>
                          <button
                            className="link"
                            onClick={() => open("Inventory", r)}
                          >
                            Edit
                          </button>
                          {!r.stock && !pending(r.id) && (
                            <button
                              className="link"
                              onClick={() => open("Archive", r)}
                            >
                              Archive
                            </button>
                          )}
                        </>
                      )}
                      {page === "Purchases" &&
                        (r.received ? (
                          date(r.received)
                        ) : (
                          <button
                            className="link"
                            onClick={() => open("Receive", r)}
                          >
                            Receive
                          </button>
                        ))}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className="empty-state">
          {home
            ? data.products.length
              ? "All products are above their thresholds."
              : "Start by adding a supplier and a product."
            : "No matching records."}
        </p>
      )}
    </div>
  );
}
