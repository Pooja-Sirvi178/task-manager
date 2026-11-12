// client/src/context/AuthContext.jsx
import { createContext, useContext, useEffect, useState } from 'react';
import * as authService from '../services/authService';
import { refreshSession, setAccessToken, setAuthFailureHandler } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true while we check for an existing session

  useEffect(() => {
    let active = true;
    setAuthFailureHandler(() => setUser(null));

    // Page load: the token in memory is gone, so try to restore the session from the cookie
    refreshSession()
      .then((data) => active && setUser(data.user))
      .catch(() => active && setUser(null)) // no cookie = simply not logged in
      .finally(() => active && setLoading(false));

    return () => { active = false; };
  }, []);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    setAccessToken(data.accessToken);
    setUser(data.user);
  };

  const register = async (details) => {
    const data = await authService.register(details);
    setAccessToken(data.accessToken);
    setUser(data.user);
  };

  const logout = async () => {
    try { await authService.logout(); } catch { /* even if the server call fails, log out locally */ }
    setAccessToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);