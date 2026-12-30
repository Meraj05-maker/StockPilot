import React from "react";
import { ArrowRight, IndianRupee, Package, TriangleAlert, Truck } from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { money, status } from "../utils/format.js";

export function Overview({ data, go }) {
  const { products, sales, orders } = data;
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - 6 + i);
    const revenue = sales
      .filter((s) => new Date(s.created).toDateString() === day.toDateString())
      .reduce((n, s) => n + s.price * s.qty, 0);
    return {
      label: day.toLocaleDateString("en-IN", { weekday: "short" }),
      revenue: revenue / 100,
    };
  });
  const stats = [
    [
      IndianRupee,
      "Sales · 7 days",
      money(Math.round(days.reduce((n, d) => n + d.revenue, 0) * 100)),
      "#2461e9",
    ],
    [
      Package,
      "Units on hand",
      products.reduce((n, p) => n + p.stock, 0),
      "#07856c",
    ],
    [
      TriangleAlert,
      "Needs restock",
      products.filter((p) => p.stock <= p.minimum).length,
      "#d17413",
    ],
    [
      Truck,
      "Pending orders",
      orders.filter((o) => !o.received).length,
      "#8053dd",
    ],
  ];
  const counts = ["In stock", "Low stock", "Out of stock"].map(
    (label) => products.filter((p) => status(p) === label).length,
  );
  const total = products.length || 1;
  const inStockEnd = (counts[0] / total) * 100;
  const lowStockEnd = ((counts[0] + counts[1]) / total) * 100;
  return (
    <>
      <div className="metrics">
        {stats.map(([Icon, label, value, color]) => (
          <div key={label} className="panel metric">
            <div className="between">
              <p>{label}</p>
              <span style={{ color, backgroundColor: color + "12" }}>
                <Icon size={19} />
              </span>
            </div>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="charts">
        <section className="panel">
          <div className="between chart-heading">
            <h2>Sales trend</h2>
            <p>Last 7 days</p>
          </div>
          <ResponsiveContainer width="100%" height={202}>
            <AreaChart
              data={days}
              margin={{ right: 16, left: 0, top: 10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3976ff" stopOpacity=".24" />
                  <stop offset="100%" stopColor="#3976ff" stopOpacity=".01" />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="4 4"
                stroke="#dae3f2"
              />
              <XAxis dataKey="label" tickLine={false} axisLine={false} dy={6} />
              <YAxis
                width={52}
                tickLine={false}
                axisLine={false}
                tickFormatter={(n) =>
                  "₹" + (n >= 1000 ? +(n / 1000).toFixed(1) + "k" : n)
                }
              />
              <Tooltip
                formatter={(n) => [money(Math.round(n * 100)), "Sales"]}
              />
              <Area
                dataKey="revenue"
                type="monotone"
                fill="url(#wash)"
                stroke="#3069ee"
                strokeWidth={3}
                dot={{ r: 3, fill: "white", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </section>
        <section className="panel">
          <h2>Stock health</h2>
          <div
            className="ring"
            style={{
              background: products.length
                ? "conic-gradient(#10aa88 " +
                  inStockEnd +
                  "%, #ffb443 " +
                  inStockEnd +
                  "% " +
                  lowStockEnd +
                  "%,#ef6464 " +
                  lowStockEnd +
                  "%)"
                : "#edf1f6",
            }}
          >
            <div>
              <strong>{products.length}</strong>
              <p>Products</p>
            </div>
          </div>
          {["In stock", "Low stock", "Out of stock"].map((name, i) => (
            <div className="between legend-row" key={name}>
              <p>
                <i
                  style={{ background: ["#10aa88", "#ffb443", "#ef6464"][i] }}
                />
                {name}
              </p>
              <b>{counts[i]}</b>
            </div>
          ))}
        </section>
      </div>
      <div className="between alerts-heading">
        <h2>Restock alerts</h2>
        <button className="link" onClick={() => go("Inventory")}>
          View inventory <ArrowRight size={15} />
        </button>
      </div>
    </>
  );
}
