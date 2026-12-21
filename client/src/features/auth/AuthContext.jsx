import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import api, { getAccessToken, setAccessToken } from '../../api/axios';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authCheckError, setAuthCheckError] = useState(false);
  const checkAuthInProgress = useRef(false);
  const hasCheckedAuth = useRef(false);

  useEffect(() => {
    const handleUnauthorized = () => {
      setAccessToken(null);
      setUser(null);
      setLoading(false);
      setAuthCheckError(false);
    };
    window.addEventListener('shreeva:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('shreeva:unauthorized', handleUnauthorized);
  }, []);

  const checkAuth = useCallback(async () => {
    // Prevent concurrent auth checks and duplicate checks
    if (checkAuthInProgress.current || hasCheckedAuth.current) {
      return;
    }
    checkAuthInProgress.current = true;
    hasCheckedAuth.current = true;

    try {
      if (!getAccessToken()) {
        setUser(null);
        setAuthCheckError(false);
        return;
      }

      const res = await api.get('/auth/me');
      setUser(res.data.data);
      setAuthCheckError(false);
    } catch (err) {
      if (err.response?.status === 401) {
        setUser(null);
        setAuthCheckError(false);
      } else {
        setAuthCheckError(true);
      }
    } finally {
      setLoading(false);
      checkAuthInProgress.current = false;
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const retryAuth = useCallback(() => {
    hasCheckedAuth.current = false;
    setAuthCheckError(false);
    setLoading(true);
    checkAuth();
  }, [checkAuth]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setAccessToken(res.data.data.accessToken);
    setUser(res.data.data.user);
    setAuthCheckError(false);
    return res.data;
  };

  const signup = async (data) => {
    const res = await api.post('/auth/signup', data);
    setAccessToken(res.data.data.accessToken);
    setUser(res.data.data.user);
    setAuthCheckError(false);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
      hasCheckedAuth.current = false;
      setAuthCheckError(false);
    }
  };

  // Expose only what's needed - checkAuth is internal, not for consumers
  return (
    <AuthContext.Provider value={{ user, loading, authCheckError, retryAuth, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);