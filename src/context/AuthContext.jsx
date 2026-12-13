import { useCallback, useEffect, useMemo, useState } from "react";
import api, {
  refreshSession,
  setAccessToken,
  setAuthFailureHandler,
} from "../services/api";
import { AuthContext } from "./auth-context";
import { connectSocket, disconnectSocket } from "../services/socket";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On page load: use the refresh cookie to restore the session
  useEffect(() => {
    let active = true;

    setAuthFailureHandler(() => setUser(null));

    refreshSession()
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const userId = user?.id;

  useEffect(() => {
    if (userId) connectSocket();
    else disconnectSocket();
  }, [userId]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    setAccessToken(data.accessToken);
    setUser(data.user);
  }, []);

  const register = useCallback(async (name, email, password) => {
    const { data } = await api.post("/auth/register", {
      name,
      email,
      password,
    });
    setAccessToken(data.accessToken);
    setUser(data.user);
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    const { data } = await api.post("/auth/google", { credential });
    setAccessToken(data.accessToken);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Even if the server call fails, clear the local session
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  // Used after the profile or password changes, so every screen shows the new data
  const updateUser = useCallback((nextUser) => setUser(nextUser), []);

  // Clears the local session without calling the server (the account was deleted)
  const endSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      loginWithGoogle,
      logout,
      updateUser,
      endSession,
    }),
    [user, loading, login, register, loginWithGoogle, logout, updateUser, endSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}