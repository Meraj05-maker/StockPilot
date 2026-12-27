import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Boxes,
  Package,
  LayoutDashboard,
  ShoppingCart,
  Truck,
  Users,
  History,
  LogOut,
  IndianRupee,
  TriangleAlert,
  Plus,
  Download,
  ArrowRight,
  X,
  Menu,
  RefreshCw,
  Warehouse,
  Search,
} from "lucide-react";
import "./style.css";

async function api(path, method = "GET", data) {
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + sessionStorage.token,
    },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) {
    if (res.status === 401 && sessionStorage.token) logout();
    throw Error(result.error);
  }
  return result;
}
function logout() {
  sessionStorage.removeItem("token");
  location.reload();
}
function Logo() {
  return (
    <div className="brand">
      <span className="logo">
        <Boxes size={24} />
      </span>
      StockPilot
    </div>
  );
}
function Access({ account = false, close }) {
  const [mode, setMode] = useState(account ? "recovery" : "login");
  const [result, done] = useState(null);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const signup = mode === "signup",
    reset = mode === "reset";
  function change(next) {
    fail("");
    setMode(next);
  }
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.sample = !!data.sample;
    if (data.confirm !== undefined && data.confirm !== data.password)
      return fail("Passwords do not match");
    delete data.confirm;
    wait(true);
    try {
      const response = await api(mode, "POST", data);
      if (response.code) done(response);
      else {
        sessionStorage.token = response.token;
        location.reload();
      }
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const title = {
    signup: "Create your workspace",
    login: "Welcome back",
    reset: "Reset your password",
    recovery: "Replace recovery code",
  }[mode];
  const action = {
    signup: "Create workspace",
    login: "Sign in",
    reset: "Reset password",
    recovery: "Generate code",
  }[mode];
  return (
    <div className={"access" + (account ? " overlay" : "")}>
      {result ? (
        <section className="panel recovery-card form-stack">
          <Logo />
          <h1>Save your recovery code</h1>
          <p>
            Keep this code in your password manager. You’ll need it with your
            email if you forget your password. Only this latest code will work.
          </p>
          <code>{result.code}</code>
          <button
            className="primary submit-button"
            onClick={() => {
              if (account) close();
              else {
                sessionStorage.token = result.token;
                location.reload();
              }
            }}
          >
            {account ? "Done" : "Open dashboard"}
          </button>
        </section>
      ) : (
        <form key={mode} className="panel form-stack" onSubmit={submit}>
          <Logo />
          <h1>{title}</h1>
          {signup && (
            <>
              <p>
                You’ll be the admin of a new business. To join an existing
                store, ask its admin for a staff login.
              </p>
              <label>
                Business name
                <input
                  name="business"
                  maxLength={80}
                  required
                  placeholder="Meraj Electronics"
                />
              </label>
              <label>
                Your name
                <input
                  name="name"
                  maxLength={80}
                  required
                  autoComplete="name"
                />
              </label>
            </>
          )}
          {!account && (
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                placeholder="you@example.com"
              />
            </label>
          )}
          {reset && (
            <>
              <p>
                Use the latest code you saved. If you lost it, contact the site
                owner. No email is sent.
              </p>
              <label>
                Recovery code
                <input name="code" required autoComplete="off" />
              </label>
            </>
          )}
          {account && (
            <p>
              Enter your password to generate a new recovery code. The previous
              code will stop working.
            </p>
          )}
          <label>
            {reset ? "New password" : "Password"}
            <input
              name="password"
              type="password"
              autoComplete={
                signup || reset ? "new-password" : "current-password"
              }
              minLength={10}
              required
              placeholder="At least 10 characters"
            />
          </label>
          {(signup || reset) && (
            <label>
              Confirm password
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />
            </label>
          )}
          {signup && (
            <label className="sample-option">
              <input type="checkbox" name="sample" defaultChecked />
              Load sample inventory and sales
            </label>
          )}
          <div role="alert">{error}</div>
          <button disabled={busy} className="primary submit-button">
            {busy ? "Please wait…" : action}
            <ArrowRight size={16} />
          </button>
          {account ? (
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </button>
          ) : mode === "login" ? (
            <div className="auth-links">
              <button
                type="button"
                disabled={busy}
                className="link"
                onClick={() => change("signup")}
              >
                Sign up
              </button>
              <button
                type="button"
                disabled={busy}
                className="link"
                onClick={() => change("reset")}
              >
                Forgot password?
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => change("login")}
            >
              Back to sign in
            </button>
          )}
        </form>
      )}
    </div>
  );
}
const money = (n) =>
  (n / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
const date = (d) =>
  new Date(d).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const status = (p) =>
  !p.stock ? "Out of stock" : p.stock <= p.minimum ? "Low stock" : "In stock";
const nav = {
  Overview: LayoutDashboard,
  Inventory: Package,
  Sales: ShoppingCart,
  Purchases: Truck,
  Suppliers: Warehouse,
  Team: Users,
  Activity: History,
};
const actions = {
  Inventory: "Add product",
  Sales: "Record sale",
  Purchases: "New order",
  Suppliers: "Add supplier",
  Team: "Add staff",
};
const input = (name, title, type = "text", value = "", min = 1, step = 1) => (
  <label>
    {title}
    <input
      required
      name={name}
      type={type}
      defaultValue={value}
      min={min}
      step={step}
      minLength={type === "password" ? 10 : undefined}
    />
  </label>
);
function Editor({ data, modal, close, refresh }) {
  const { kind, row } = modal;
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const ref = useRef(null),
    [requestId] = useState(() => crypto.randomUUID());
  useEffect(() => {
    ref.current.showModal();
  }, []);
  const [selected, select] = useState(row?.id || data.products[0]?.id);
  const current = data.products.find((p) => p.id === Number(selected));
  const product = kind === "Inventory";
  const paths = {
    Inventory: "products" + (row ? "/" + row.id : ""),
    Sales: "sales",
    Purchases: "orders",
    Suppliers: "suppliers",
    Team: "team",
    Receive: "orders/" + row?.id + "/receive",
    Archive: "products/" + row?.id,
  };
  const title = product && row ? "Edit product" : actions[kind] || kind;
  async function submit(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    setBusy(true);
    try {
      await api(
        paths[kind],
        kind === "Archive" ? "DELETE" : product && row ? "PATCH" : "POST",
        { ...body, requestId },
      );
      close();
      refresh();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <dialog ref={ref} onCancel={close}>
      <form className="form-stack" onSubmit={submit}>
        <div className="between">
          <h2>{title}</h2>
          <button type="button" onClick={close} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {product && (
          <>
            {input("name", "Product name", "text", row?.name)}
            {!row && input("sku", "SKU (unique product code)")}
            <label>
              Supplier
              <select required name="supplier" defaultValue={row?.supplier}>
                {data.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            {!data.suppliers.length && (
              <p>Add a supplier in Suppliers first.</p>
            )}
            {input(
              "price",
              "Selling price (₹)",
              "number",
              row ? row.price / 100 : "",
              0.01,
              0.01,
            )}
            {!row && input("stock", "Opening stock", "number", 0, 0)}
            {input(
              "minimum",
              "Low-stock threshold",
              "number",
              row?.minimum ?? 5,
              0,
            )}
          </>
        )}
        {["Sales", "Purchases"].includes(kind) && (
          <>
            <label>
              Product
              <select
                required
                name="product"
                value={selected}
                onChange={(e) => select(e.target.value)}
              >
                {data.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.sku}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {current
                ? current.stock +
                  " available · " +
                  (kind === "Sales"
                    ? money(current.price) + " each"
                    : "Supplier — " + current.vendor)
                : "Add a product in Inventory first."}
            </p>
            {input("qty", "Quantity", "number", 1)}
          </>
        )}
        {["Suppliers", "Team"].includes(kind) && (
          <>
            {input("name", "Name")}
            {input("email", "Email", "email")}
            {kind === "Team" &&
              input("password", "Password (10+ characters)", "password")}
          </>
        )}
        {kind === "Receive" && (
          <p>
            Confirm that all {row.qty} units of {row.name} arrived. This adds
            them to inventory.
          </p>
        )}
        {kind === "Archive" && (
          <p>
            Remove {row.name} from active inventory? Its sales history and SKU
            will be retained.
          </p>
        )}
        <div role="alert">{error}</div>
        <button className="primary submit-button" disabled={busy}>
          {busy ? "Saving…" : title}
        </button>
      </form>
    </dialog>
  );
}
function Overview({ data, go }) {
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
  const a = (counts[0] / products.length) * 100,
    b = ((counts[0] + counts[1]) / products.length) * 100;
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
                  a +
                  "%, #ffb443 " +
                  a +
                  "% " +
                  b +
                  "%,#ef6464 " +
                  b +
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
function exportCSV(page, rows) {
  const keys = Object.keys(rows[0]);
  function escape(value) {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  const csv = [keys, ...rows.map((r) => keys.map((k) => r[k]))]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = page + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Records({ data, page, open, admin }) {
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
function Dashboard() {
  const [recover, setRecover] = useState(false);
  const [data, setData] = useState(null),
    [page, change] = useState("Overview"),
    [modal, edit] = useState(null),
    [error, setError] = useState(""),
    [menu, toggle] = useState(false);
  async function refresh() {
    try {
      setData(await api("dashboard"));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  function go(name) {
    change(name);
    toggle(false);
  }
  function open(kind, row) {
    edit({ kind, row });
  }
  if (!data)
    return (
      <div className="loading">
        {error || "Loading inventory…"}
        {error && <button onClick={refresh}>Retry</button>}
      </div>
    );
  const admin = data.user.role === "Admin";
  const action = page === "Overview" ? "Sales" : page;
  return (
    <>
      {menu && (
        <button
          className="menu-overlay"
          onClick={() => toggle(false)}
          aria-label="Close navigation"
        />
      )}
      <aside className={menu ? "show" : ""}>
        <Logo />
        <div className="nav-label">{data.user.business}</div>
        {Object.entries(nav).map(
          ([key, Icon]) =>
            (admin || key !== "Team") && (
              <button
                key={key}
                className={page === key ? "active" : ""}
                onClick={() => go(key)}
              >
                <Icon size={18} />
                {key}
              </button>
            ),
        )}
        <div className="account">
          <div className="account-info">
            <b className="avatar">{data.user.name.slice(0, 2).toUpperCase()}</b>
            <div className="account-name">
              {data.user.name}
              <div className="account-role">{data.user.role}</div>
            </div>
          </div>
          <button
            onClick={() => {
              toggle(false);
              setRecover(true);
            }}
          >
            Recovery code
          </button>
          <button onClick={logout}>
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>
      {recover && <Access account close={() => setRecover(false)} />}
      <main>
        <div className="between page-heading">
          <div className="page-title">
            <button
              className="menu-button"
              onClick={() => toggle(true)}
              aria-label="Menu"
            >
              <Menu />
            </button>
            <div>
              <h1>{page}</h1>
              <p className="page-date">
                {page === "Activity"
                  ? "Latest 100 changes"
                  : new Date().toLocaleDateString("en-IN", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
              </p>
            </div>
          </div>
          <div className="page-actions">
            <button
              className="secondary"
              aria-label="Refresh"
              onClick={refresh}
            >
              <RefreshCw size={16} />
            </button>
            {actions[action] && (admin || action === "Sales") && (
              <button className="primary" onClick={() => open(action)}>
                <Plus size={17} />
                {actions[action]}
              </button>
            )}
          </div>
        </div>
        {error && <div role="alert">{error}</div>}
        {page === "Overview" && <Overview data={data} go={go} />}
        <Records key={page} {...{ data, page, open, admin }} />
      </main>
      {modal && (
        <Editor {...{ data, modal, refresh }} close={() => edit(null)} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  sessionStorage.token ? <Dashboard /> : <Access />,
);
