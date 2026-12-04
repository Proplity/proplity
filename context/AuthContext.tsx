'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuthRefresh } from '@/hooks/useAuthRefresh';

export type UserRole = 'manager' | 'tenant' | 'landlord' | 'vendor' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: string;
  phoneNumber?: string | null;
  bio?: string | null;
  yearOfBirth?: number | null;
  emergencyContactName?: string | null;
  emergencyContactRelationship?: string | null;
  emergencyContactPhone?: string | null;
  previousLandlordPhone?: string | null;
  previousLandlordEmail?: string | null;
  idDocumentUrl?: string | null;
  vendorVerification?: 'PENDING' | 'VERIFIED' | 'REJECTED' | null;
  vendorVerificationNote?: string | null;
  lastLoginAt?: string;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  /**
   * Whether `user` holds the whole profile. The page's first render and the sign-in answer carry
   * only id, role and the like, so check this before calling anything about a profile missing.
   */
  profileLoaded: boolean;
  login: (
    credentials: { email: string; password: string; rememberMe?: boolean },
    options?: { admin?: boolean },
  ) => Promise<{ success: boolean; error?: string; user?: User }>;
  register: (data: {
    email: string;
    password: string;
    name: string;
    role?: string;
    landlordCode?: string;
    vendor?: {
      businessName: string;
      serviceCategory?: string;
      coverageStates?: string[];
      cacNumber?: string;
    };
  }) => Promise<{ success: boolean; error?: string; requiresVerification?: boolean }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeUser(
  rawUser: (Partial<User> & { role?: string }) | null | undefined,
): User | null {
  if (!rawUser) return null;
  return {
    ...(rawUser as User),
    role: (rawUser.role || 'tenant').toLowerCase() as UserRole,
  };
}

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode;
  initialUser?: User | null;
}) {
  const [user, setUser] = useState<User | null>(normalizeUser(initialUser));
  const [loading, setLoading] = useState(initialUser ? false : true);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Mount proactive silent refresh interval — only when authenticated
  useAuthRefresh(!!user);

  const fetchUser = async () => {
    try {
      let res = await fetch('/api/v1/auth/me');

      if (res.status === 401) {
        // Attempt silent token refresh before discarding session
        const refreshRes = await fetch('/api/v1/auth/refresh', { method: 'POST' });
        if (refreshRes.ok) {
          res = await fetch('/api/v1/auth/me');
        }
      }

      if (res.ok) {
        const data = await res.json();
        setUser(normalizeUser(data.user));
        setProfileLoaded(true);
      } else {
        setUser(null);
        setProfileLoaded(false);
      }
    } catch {
      setUser(null);
      setProfileLoaded(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchUser();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Admins sign in through their own endpoint, and only through it (lib/auth/loginFlow.ts).
  const login = async (
    credentials: { email: string; password: string; rememberMe?: boolean },
    options?: { admin?: boolean },
  ) => {
    try {
      const res = await fetch(options?.admin ? '/api/v1/auth/admin/login' : '/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });

      const data = await res.json();

      if (!res.ok) {
        return { success: false, error: data.error || 'Login failed' };
      }

      const normalized = normalizeUser(data.user);
      setProfileLoaded(false);
      setUser(normalized);
      // The sign-in answer has no profile fields. A failure here leaves the session as it is.
      try {
        const me = await fetch('/api/v1/auth/me');
        if (me.ok) {
          setUser(normalizeUser((await me.json()).user));
          setProfileLoaded(true);
        }
      } catch {}
      return { success: true, user: normalized || undefined };
    } catch {
      return { success: false, error: 'Network error during login' };
    }
  };

  const register = async (data: {
    email: string;
    password: string;
    name: string;
    role?: string;
    landlordCode?: string;
    vendor?: {
      businessName: string;
      serviceCategory?: string;
      coverageStates?: string[];
      cacNumber?: string;
    };
  }) => {
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const resData = await res.json();

      if (!res.ok) {
        return { success: false, error: resData.error || 'Registration failed' };
      }

      // No session is established at registration time anymore -- the
      // account is PENDING_VERIFICATION until the emailed link is used, so
      // there's no `user` to log in as yet (setUser would just be wrong).
      return { success: true, requiresVerification: true };
    } catch {
      return { success: false, error: 'Network error during registration' };
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout fetch errors
    } finally {
      setUser(null);
      setProfileLoaded(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        profileLoaded,
        login,
        register,
        logout,
        refreshUser: fetchUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
