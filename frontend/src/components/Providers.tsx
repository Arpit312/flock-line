'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { io, type Socket } from 'socket.io-client';
import { I18nProvider } from '@/lib/i18n';
import {
  API_BASE,
  apiFetch,
  getAccessToken,
  getActiveFarmId,
  setAccessToken,
  setActiveFarmId,
  WS_BASE,
} from '@/lib/api';

export interface FarmSummary {
  id: string;
  name: string;
  village?: string;
  district?: string;
  state?: string;
  tz: string;
  role: string;
  permission?: string;
}

export interface UserSummary {
  id: string;
  name: string;
  phoneMasked: string;
  language: 'hi' | 'en';
  isPlatformAdmin?: boolean;
}

interface AuthCtx {
  user: UserSummary | null;
  farms: FarmSummary[];
  activeFarm: FarmSummary | null;
  setActiveFarm: (farmId: string) => void;
  loading: boolean;
  authError: string | null;
  refreshMe: () => Promise<void>;
  logout: () => Promise<void>;
  socket: Socket | null;
  socketConnected: boolean;
}

const AuthContext = createContext<AuthCtx>({
  user: null,
  farms: [],
  activeFarm: null,
  setActiveFarm: () => {},
  loading: true,
  authError: null,
  refreshMe: async () => {},
  logout: async () => {},
  socket: null,
  socketConnected: false,
});

export function useAuth() {
  return useContext(AuthContext);
}

function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [farms, setFarms] = useState<FarmSummary[]>([]);
  const [activeFarmIdState, setActiveFarmIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const refreshMe = async () => {
    try {
      setAuthError(null);
      // Avoid a wasted 401 round-trip when accessToken is not yet in memory
      if (!getAccessToken()) {
        try {
          const r = await fetch(`${API_BASE.replace(/\/+$/, '')}/api/v1/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
          });
          if (r.ok) {
            const refData = await r.json();
            if (refData?.accessToken) {
              setAccessToken(refData.accessToken);
            }
          }
        } catch {
          // fall through
        }
        if (!getAccessToken()) {
          setUser(null);
          setFarms([]);
          return;
        }
      }
      const data = await apiFetch<{ user: UserSummary; farms: FarmSummary[] }>('/api/v1/me');
      setUser(data.user);
      setFarms(data.farms);
      const savedFarm = getActiveFarmId();
      if (savedFarm && data.farms.some((f) => f.id === savedFarm)) {
        setActiveFarmIdState(savedFarm);
      } else if (data.farms.length > 0) {
        const first = data.farms[0]!.id;
        setActiveFarmIdState(first);
        setActiveFarmId(first);
      }
    } catch (e: any) {
      if (e?.status === 401) {
        setAccessToken(null);
        setUser(null);
        setFarms([]);
      } else {
        setAuthError(e?.message ?? 'Session error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMe();
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    if (!user || !token || !activeFarmIdState) return;
    // Vercel Serverless does not keep persistent WebSockets open; avoid futile retry loops
    if (WS_BASE.includes('.vercel.app')) return;
    const s = io(WS_BASE, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });
    const onConnect = () => {
      setSocketConnected(true);
      s.emit('farm:join', activeFarmIdState);
    };
    const onDisconnect = () => setSocketConnected(false);
    const onError = () => setSocketConnected(false);

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('connect_error', onError);
    setSocket(s);

    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('connect_error', onError);
      s.disconnect();
      setSocket(null);
      setSocketConnected(false);
    };
  }, [user, activeFarmIdState]);

  const setActiveFarm = (id: string) => {
    setActiveFarmIdState(id);
    setActiveFarmId(id);
    if (socket) socket.emit('farm:join', id);
  };

  const logout = async () => {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAccessToken(null);
    setActiveFarmId(null);
    setUser(null);
    setFarms([]);
    window.location.href = '/login';
  };

  const activeFarm = farms.find((f) => f.id === activeFarmIdState) ?? farms[0] ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        farms,
        activeFarm,
        setActiveFarm,
        loading,
        authError,
        refreshMe,
        logout,
        socket,
        socketConnected,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 10 * 60_000,
            retry: 1,
            refetchOnWindowFocus: false,
            refetchOnMount: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <I18nProvider>
          <AuthProvider>{children}</AuthProvider>
        </I18nProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
