import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { clearTokens, getAccess, getRefresh, setTokens } from "./api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getAccess()));

  // restore the session on page load
  useEffect(() => {
    if (!getAccess()) return;
    api
      .get("/auth/me/")
      .then((res) => setUser(res.data))
      .catch(() => clearTokens())
      .finally(() => setLoading(false));
  }, []);

  // the axios interceptor fires this when refreshing fails
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener("auth:logout", onLogout);
    return () => window.removeEventListener("auth:logout", onLogout);
  }, []);

  const login = useCallback(async (username, password) => {
    const { data } = await api.post("/auth/login/", { username, password });
    setTokens(data.access, data.refresh);
    const me = await api.get("/auth/me/");
    setUser(me.data);
  }, []);

  const register = useCallback(
    async (username, email, password) => {
      await api.post("/auth/register/", { username, email, password });
      await login(username, password);
    },
    [login]
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout/", { refresh: getRefresh() });
    } catch {
      /* token may already be expired; we're logging out anyway */
    }
    clearTokens();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
