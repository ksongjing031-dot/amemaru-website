import { onAuthStateChanged, type User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { isFirebaseConfigured } from '../lib/config';
import { getAdminAuth, isRegisteredAdmin } from './adminFirebase';

export type AdminState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'notAdmin'; user: User }
  | { status: 'admin'; user: User }
  | { status: 'error'; message: string };

const AdminContext = createContext<AdminState>({ status: 'loading' });

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminState>(() =>
    isFirebaseConfigured ? { status: 'loading' } : { status: 'error', message: 'Firebase の設定値がありません。' },
  );

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(getAdminAuth(), (user) => {
      if (!user) {
        setState({ status: 'signedOut' });
        return;
      }
      isRegisteredAdmin(user.uid).then(
        (admin) => setState(admin ? { status: 'admin', user } : { status: 'notAdmin', user }),
        () => setState({ status: 'notAdmin', user }),
      );
    });
  }, []);

  return <AdminContext.Provider value={state}>{children}</AdminContext.Provider>;
}

export function useAdmin(): AdminState {
  return useContext(AdminContext);
}
