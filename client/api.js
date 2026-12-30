export async function api(path, method = "GET", data) {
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

export function logout() {
  sessionStorage.removeItem("token");
  location.reload();
}
