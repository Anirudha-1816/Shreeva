import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import api, { clearAuthSession, rememberAuthSession } from '../../api/axios';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const checkAuthInProgress = useRef(false);
  const hasCheckedAuth = useRef(false);

  const checkAuth = useCallback(async () => {
    // Prevent concurrent auth checks and duplicate checks
    if (checkAuthInProgress.current || hasCheckedAuth.current) {
      return;
    }
    checkAuthInProgress.current = true;
    hasCheckedAuth.current = true;

    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data);
      rememberAuthSession();
    } catch (err) {
      setUser(null);
    } finally {
      setLoading(false);
      checkAuthInProgress.current = false;
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.data.data.user);
    rememberAuthSession();
    return res.data;
  };

  const signup = async (data) => {
    const res = await api.post('/auth/signup', data);
    setUser(res.data.data.user);
    rememberAuthSession();
    return res.data;
  };

  const logout = async () => {
    await api.post('/auth/logout');
    setUser(null);
    clearAuthSession();
    // Reset auth check flag so next login can re-verify
    hasCheckedAuth.current = false;
  };

  // Expose only what's needed - checkAuth is internal, not for consumers
  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);