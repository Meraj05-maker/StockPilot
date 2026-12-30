export const money = (n) =>
  (n / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
export const date = (d) =>
  new Date(d).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export const status = (p) =>
  !p.stock ? "Out of stock" : p.stock <= p.minimum ? "Low stock" : "In stock";
