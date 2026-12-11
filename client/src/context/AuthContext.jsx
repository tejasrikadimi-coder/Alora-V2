import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import * as authApi from "../api/authApi.js";
import {
  refreshAccessToken,
  registerAuthCallbacks,
  setAccessToken,
} from "../api/axiosInstance.js";

const AuthContext = createContext(null);

function clearLegacyStorage() {
  localStorage.removeItem("alora_token");
  localStorage.removeItem("alora_user");
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setTokenState] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const applySession = useCallback((nextUser, nextToken) => {
    clearLegacyStorage();
    setAccessToken(nextToken || null);
    setTokenState(nextToken || null);
    setUser(nextUser || null);
  }, []);

  const clearSession = useCallback(() => {
    clearLegacyStorage();
    setAccessToken(null);
    setTokenState(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerAuthCallbacks({
      onRefreshed: ({ user: nextUser, accessToken: nextToken }) => {
        if (nextUser) setUser(nextUser);
        setTokenState(nextToken || null);
      },
      onAuthFailure: () => {
        clearSession();
      },
    });

    return () => {
      registerAuthCallbacks({ onRefreshed: null, onAuthFailure: null });
    };
  }, [clearSession]);

  useEffect(() => {
    let cancelled = false;

    async function hydrateSession() {
      clearLegacyStorage();
      try {
        const { user: nextUser, accessToken: nextToken } = await refreshAccessToken();
        if (!cancelled) {
          setUser(nextUser || null);
          setTokenState(nextToken || null);
        }
      } catch {
        if (!cancelled) {
          clearSession();
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    hydrateSession();
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const response = await authApi.login(credentials);
      const { user: nextUser, accessToken: nextToken } = response.data?.data ?? {};
      applySession(nextUser, nextToken);
      return nextUser;
    },
    [applySession]
  );

  const register = useCallback(
    async (details) => {
      const response = await authApi.register(details);
      const { user: nextUser, accessToken: nextToken } = response.data?.data ?? {};
      applySession(nextUser, nextToken);
      return nextUser;
    },
    [applySession]
  );

  const loginWithGoogle = useCallback(
    async (credential) => {
      const response = await authApi.googleLogin(credential);
      const { user: nextUser, accessToken: nextToken } = response.data?.data ?? {};
      applySession(nextUser, nextToken);
      return nextUser;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const response = await authApi.getCurrentUser();
    const nextUser = response.data?.data?.user || null;
    setUser(nextUser);
    return nextUser;
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      register,
      loginWithGoogle,
      logout,
      refreshUser,
      signIn: applySession,
      signOut: logout,
    }),
    [
      user,
      accessToken,
      isLoading,
      login,
      register,
      loginWithGoogle,
      logout,
      refreshUser,
      applySession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}