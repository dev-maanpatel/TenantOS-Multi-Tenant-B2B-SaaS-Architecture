const TOKEN_KEY = "tenantos_token";

export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (t) => sessionStorage.setItem(TOKEN_KEY, t),
  clear: () => sessionStorage.removeItem(TOKEN_KEY)
};

// Set by the auth provider: called when the server says the session is over.
let onSessionEnded = () => {};
export const setSessionEndedHandler = (fn) => {
  onSessionEnded = fn;
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", body, query } = {}) {
  const token = tokenStore.get();
  const search = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v !== "" && v != null))}` : "";
  let res;
  try {
    res = await fetch(`/api${path}${search}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // An expired, revoked or foreign token: the session is over everywhere.
    if (token && (res.status === 401 || data.message === "Token does not belong to this tenant")) {
      onSessionEnded(data.message);
    }
    throw new ApiError(res.status, data.message || `Request failed (${res.status})`);
  }
  return data;
}
