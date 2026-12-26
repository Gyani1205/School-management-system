import { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!tokenStore.get());

  useEffect(() => {
    // An expired token anywhere in the app returns the user to the login page.
    const id = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401) {
        tokenStore.clear();
        setUser(null);
      }
      return Promise.reject(error);
    });
    if (tokenStore.get()) {
      api.get('/auth/me').then((res) => setUser(res.data.user)).catch(() => {}).finally(() => setReady(true));
    }
    return () => api.interceptors.response.eject(id);
  }, []);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    tokenStore.set(data.token);
    setUser(data.user);
  };

  const logout = () => {
    tokenStore.clear();
    sessionStorage.clear();
    window.location.assign('/login');
  };

  return <AuthContext.Provider value={{ user, ready, login, logout }}>{children}</AuthContext.Provider>;
}
