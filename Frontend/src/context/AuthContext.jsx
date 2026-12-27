import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  getStoredAuth,
  saveStoredAuth,
  setAuthExpiredListener,
} from "../services/apiClient";
import { accountsApi } from "../services/endpoints";

const AuthContext = createContext(null);

export function AuthProvider({ children, onNotify }) {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [loadingUser, setLoadingUser] = useState(false);

  const clearSession = useCallback(() => {
    saveStoredAuth(null);
    setAuth(null);
  }, []);

  useEffect(() => {
    setAuthExpiredListener(() => {
      clearSession();
      if (onNotify) {
        const isEn = document.documentElement.lang === "en";
        onNotify(
          isEn
            ? "Your session has expired. Please log in again."
            : "সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পুনরায় লগইন করুন।",
          "info"
        );
      }
    });
  }, [clearSession, onNotify]);

  const refreshProfile = useCallback(async () => {
    const current = getStoredAuth();
    if (!current?.access) return null;
    setLoadingUser(true);
    try {
      const user = await accountsApi.me();
      const updated = { ...current, user };
      saveStoredAuth(updated);
      setAuth(updated);
      return user;
    } catch {
      return current.user || null;
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    if (auth?.access && !auth?.user) {
      refreshProfile();
    }
  }, [auth?.access, auth?.user, refreshProfile]);

  const saveTokensAndLoadUser = useCallback(async (tokens) => {
    const temp = {
      access: tokens.access,
      refresh: tokens.refresh,
      roles: tokens.roles || [],
      seller_status: tokens.seller_status || null,
      user: null,
    };
    saveStoredAuth(temp);
    setAuth(temp);
    const user = await accountsApi.me();
    const full = { ...temp, user, roles: user.roles || temp.roles };
    saveStoredAuth(full);
    setAuth(full);
    return full;
  }, []);

  const login = useCallback(
    async (email, password) => {
      const tokens = await accountsApi.login(email, password);
      return saveTokensAndLoadUser(tokens);
    },
    [saveTokensAndLoadUser]
  );

  const logout = useCallback(async () => {
    const current = getStoredAuth();
    try {
      if (current?.refresh) {
        await accountsApi.logout(current.refresh);
      }
    } catch {
      // ignore if token already expired
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const roles = auth?.user?.roles || auth?.roles || [];
  const isAuthenticated = Boolean(auth?.access);
  const isCustomer = roles.includes("CUSTOMER");
  const isSeller = roles.includes("SELLER");
  const isApprovedSeller = isSeller && (auth?.user?.seller_status === "APPROVED" || auth?.seller_status === "APPROVED");
  const isManagerOrAdmin = roles.includes("MANAGER") || roles.includes("ADMIN");

  return (
    <AuthContext.Provider
      value={{
        auth,
        user: auth?.user || null,
        roles,
        isAuthenticated,
        isCustomer,
        isSeller,
        isApprovedSeller,
        isManagerOrAdmin,
        loadingUser,
        login,
        logout,
        saveTokensAndLoadUser,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
