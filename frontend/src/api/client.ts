const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

export function mediaUrl(path?: string | null): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const origin = API_BASE.startsWith("http") ? new URL(API_BASE).origin : "";
  return `${origin}${path}`;
}

export function getOwnerToken(): string | null {
  return localStorage.getItem("spb_owner_token");
}

export function setOwnerToken(token: string | null) {
  if (token) {
    localStorage.setItem("spb_owner_token", token);
  } else {
    localStorage.removeItem("spb_owner_token");
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  auth = false
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getOwnerToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data.detail) {
        detail = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore
    }
    throw new Error(detail);
  }

  if (res.status === 204) {
    return {} as T;
  }
  return res.json() as Promise<T>;
}

export { API_BASE };
