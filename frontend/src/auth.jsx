import { createContext, useContext, useEffect, useState } from "react";
import { api, tokenStore } from "./lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  // Restore the session from a stored token.
  useEffect(() => {
    if (!tokenStore.get()) return;
    api("/auth/me")
      .then((d) => setUser(d.user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const data = await api("/auth/login", { method: "POST", body: { email, password } });
    tokenStore.set(data.token);
    setUser(data.user);
  }

  // The server ends every session on a password change, so keep the new token.
  async function changePassword(currentPassword, newPassword) {
    const { token } = await api("/auth/password", {
      method: "POST",
      body: { currentPassword, newPassword }
    });
    tokenStore.set(token);
  }

  function logout() {
    tokenStore.clear();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

const RANK = { member: 1, manager: 2, admin: 3 };
export const can = (user, minimumRole) => (RANK[user?.role] ?? 0) >= RANK[minimumRole];
