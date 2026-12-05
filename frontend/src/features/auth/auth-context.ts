import { createContext } from 'react';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  clinicId: string | null;
}

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
