import React, { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { api } from "../api.js";
import { actions } from "../navigation.js";
import { money } from "../utils/format.js";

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

export function Editor({ data, modal, close, refresh }) {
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
