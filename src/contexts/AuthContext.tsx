import React, { createContext, useContext, useEffect, useState } from 'react';

interface UserProfile {
  uid: string;
  email: string;
  role: 'admin' | 'user';
  displayName?: string;
  createdAt: string;
}

interface StoredUser extends UserProfile {
  password?: string;
}

interface AuthContextType {
  user: { uid: string; email: string; displayName?: string } | null;
  profile: UserProfile | null;
  loading: boolean;
  login: (email: string, password?: string) => void;
  signup: (email: string, password?: string, name?: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ uid: string; email: string; displayName?: string } | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('crm_user');
    const storedProfile = localStorage.getItem('crm_profile');
    
    if (storedUser && storedProfile) {
      setUser(JSON.parse(storedUser));
      setProfile(JSON.parse(storedProfile));
    }
    setLoading(false);
  }, []);

  const getStoredUsers = (): StoredUser[] => {
    const users = localStorage.getItem('crm_registered_users');
    return users ? JSON.parse(users) : [];
  };

  const saveStoredUsers = (users: StoredUser[]) => {
    localStorage.setItem('crm_registered_users', JSON.stringify(users));
  };

  const login = (email: string, password?: string) => {
    const users = getStoredUsers();
    const foundUser = users.find(u => u.email === email && u.password === password);

    if (!foundUser) {
      throw new Error('Invalid email or password');
    }

    const newUser = { uid: foundUser.uid, email: foundUser.email, displayName: foundUser.displayName };
    setUser(newUser);
    setProfile(foundUser);
    localStorage.setItem('crm_user', JSON.stringify(newUser));
    localStorage.setItem('crm_profile', JSON.stringify(foundUser));
  };

  const signup = (email: string, password?: string, name?: string) => {
    const users = getStoredUsers();
    if (users.some(u => u.email === email)) {
      throw new Error('User already exists');
    }

    const uid = btoa(email + Date.now());
    const isDefaultAdmin = email === "itzaqib248@gmail.com";
    const newProfile: StoredUser = {
      uid,
      email,
      password,
      role: isDefaultAdmin ? 'admin' : 'user',
      displayName: name || '',
      createdAt: new Date().toISOString()
    };

    users.push(newProfile);
    saveStoredUsers(users);

    const newUser = { uid, email, displayName: name };
    setUser(newUser);
    setProfile(newProfile);
    localStorage.setItem('crm_user', JSON.stringify(newUser));
    localStorage.setItem('crm_profile', JSON.stringify(newProfile));
  };

  const logout = () => {
    setUser(null);
    setProfile(null);
    localStorage.removeItem('crm_user');
    localStorage.removeItem('crm_profile');
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
