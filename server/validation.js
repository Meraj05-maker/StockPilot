export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

export function str(value, max = 80) {
  check(
    typeof value === "string" && value.trim() && value.trim().length <= max,
    "Check required fields and length",
  );
  return value.trim();
}

export function email(value) {
  const result = str(value, 160).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result), "Enter a valid email");
  return result;
}

export function number(value, min = 1, max = 1000000) {
  const n = Number(value);
  check(
    ["string", "number"].includes(typeof value) &&
      String(value).trim() &&
      Number.isInteger(n) &&
      n >= min &&
      n <= max,
    "Enter a whole number from " + min + " to " + max,
  );
  return n;
}
