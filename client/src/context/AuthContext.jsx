import { createContext, useContext, useMemo, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("alora_user") || "null");
    } catch {
      return null;
    }
  });
  const value = useMemo(() => ({
    user,
    signIn(nextUser, token) {
      localStorage.setItem("alora_user", JSON.stringify(nextUser));
      if (token) localStorage.setItem("alora_token", token);
      setUser(nextUser);
    },
    signOut() {
      localStorage.removeItem("alora_user");
      localStorage.removeItem("alora_token");
      setUser(null);
    },
  }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
