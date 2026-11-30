import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { refreshSession, setAccessToken, setSignedOutHandler, type Session, type User } from "@/shared/api/axiosClient";

interface AuthState {
  user: User | null;
  ready: boolean;
  start: (session: Session) => void;
  end: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const queries = useQueryClient();

  const start = useCallback((session: Session) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
  }, []);

  // clearing cached data so the next account never sees it
  const end = useCallback(() => {
    setAccessToken("");
    setUser(null);
    queries.clear();
  }, [queries]);

  useEffect(() => {
    setSignedOutHandler(end);
    refreshSession().then(start, () => {}).finally(() => setReady(true));
  }, [start, end]);

  const value = useMemo(() => ({ user, ready, start, end }), [user, ready, start, end]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuthContext needs AuthProvider");
  return context;
}
