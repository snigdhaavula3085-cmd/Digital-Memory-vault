const API_BASE = import.meta.env.VITE_API_BASE || "/api";

function getTokens() {
  try {
    return {
      access: localStorage.getItem("dmv_access"),
      refresh: localStorage.getItem("dmv_refresh"),
    };
  } catch {
    return { access: null, refresh: null };
  }
}

export function setTokens(access, refresh) {
  if (access) localStorage.setItem("dmv_access", access);
  if (refresh) localStorage.setItem("dmv_refresh", refresh);
}

export function clearTokens() {
  localStorage.removeItem("dmv_access");
  localStorage.removeItem("dmv_refresh");
}

async function refreshAccessToken() {
  const { refresh } = getTokens();
  if (!refresh) return null;
  const res = await fetch(`${API_BASE}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!res.ok) {
    clearTokens();
    return null;
  }
  const data = await res.json();
  setTokens(data.access, data.refresh || refresh);
  return data.access;
}

export async function apiRequest(path, { method = "GET", body, isFormData = false, auth = true } = {}) {
  const headers = {};
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const { access } = getTokens();
    if (access) headers.Authorization = `Bearer ${access}`;
  }

  let response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  if (response.status === 401 && auth) {
    const nextAccess = await refreshAccessToken();
    if (nextAccess) {
      headers.Authorization = `Bearer ${nextAccess}`;
      response = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
      });
    }
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) {
    const errMsg =
      typeof data === "object" && data !== null
        ? data.detail || Object.values(data).flat().join(" ")
        : String(data);
    const err = new Error(errMsg || "Request failed");
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function formatBytes(bytes = 0) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
