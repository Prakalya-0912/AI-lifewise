
import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '../api/client';

const AuthContext = createContext(null);
const DEMO_TOKEN = 'lifewise-local-demo';

const demoUser = {
  id: 1,
  name: 'Alex Morgan',
  full_name: 'Alex Morgan',
  email: 'demo@lifewise.ai',
  role: 'user',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = getToken();

    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    if (token === DEMO_TOKEN) {
      setUser(demoUser);
      setLoading(false);
      return;
    }

    try {
      const me = await apiFetch('/auth/me');
      setUser(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const demoLogin = async () => {
    setToken(DEMO_TOKEN);
    setUser(demoUser);
    return demoUser;
  };

  const login = async () => demoLogin();
  const register = async () => demoLogin();

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        login,
        register,
        demoLogin,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
