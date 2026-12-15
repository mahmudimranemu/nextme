import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../../data/supabaseClient';

export interface SessionState {
  /** True until the stored session has been read once. */
  loading: boolean;
  session: Session | null;
}

/** Tracks the Supabase auth session; refreshes tokens while foregrounded. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ loading: true, session: null });

  useEffect(() => {
    if (!supabase) {
      setState({ loading: false, session: null });
      return;
    }
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) setState({ loading: false, session: data.session });
      })
      .catch(() => {
        if (mounted) setState({ loading: false, session: null });
      });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setState({ loading: false, session });
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (!supabase) return;
      if (next === 'active') void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
      appState.remove();
    };
  }, []);

  return state;
}
