import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

function readUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);

  const saveUser = (u) => {
    localStorage.setItem('user', JSON.stringify(u));
    setUser(u);
  };

  const login = ({ token, user }) => {
    localStorage.setItem('token', token);
    saveUser(user);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  // բացելիս թարմացնում ենք պրոֆիլի տվյալները սերվերից
  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api('/me')
      .then(saveUser)
      .catch((e) => {
        if (e.status === 401) logout();
      });
  }, []);

  return <AuthContext.Provider value={{ user, login, logout, saveUser }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
