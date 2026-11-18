import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, setToken } from "./api";

const AuthContext = createContext(null);
const USER_KEY = "ridemate_user";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
  });

  const save = useCallback((u, token) => {
    if (token) setToken(token);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    window.addEventListener("ridemate:logout", logout);
    return () => window.removeEventListener("ridemate:logout", logout);
  }, [logout]);

  const login = async (email, password, userType) => {
    const { token, user: u } = await api.post("/auth/login", { email, password, userType });
    save(u, token);
    return u;
  };

  const signup = async (role, form) => {
    const { token, ...u } = await api.post(`/profile/${role}`, form);
    save(u, token);
    return u;
  };

  const updateUser = (u) => save(u);

  return (
    <AuthContext.Provider value={{ user, isDriver: user?.userType === "driver", login, signup, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
