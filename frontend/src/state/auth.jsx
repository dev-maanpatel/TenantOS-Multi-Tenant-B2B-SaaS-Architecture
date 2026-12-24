import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, setSessionEndedHandler, tokenStore } from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [tenant, setTenant] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));
  const [notice, setNotice] = useState("");

  const logout = useCallback((message = "") => {
    tokenStore.clear();
    setUser(null);
    setNotice(message);
  }, []);

  useEffect(() => {
    setSessionEndedHandler((message) => logout(message || "Your session ended. Sign in again."));
  }, [logout]);

  // Restore the session from a stored token.
  useEffect(() => {
    if (!tokenStore.get()) return;
    api("/auth/me")
      .then((d) => {
        setUser(d.user);
        setTenant(d.tenant);
      })
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const data = await api("/auth/login", { method: "POST", body: { email, password } });
    tokenStore.set(data.token);
    const me = await api("/auth/me");
    setTenant(me.tenant);
    setUser(data.user);
    setNotice("");
  }

  async function updateProfile(changes) {
    const { user: updated } = await api("/auth/me", { method: "PATCH", body: changes });
    setUser(updated);
  }

  // The server ends every session on a password change, so keep the new token.
  async function changePassword(currentPassword, newPassword) {
    const { token } = await api("/auth/password", { method: "POST", body: { currentPassword, newPassword } });
    tokenStore.set(token);
  }

  return (
    <AuthContext.Provider value={{ user, tenant, loading, notice, login, logout, updateProfile, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
