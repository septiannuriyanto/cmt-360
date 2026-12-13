import { useCallback, useEffect, useState } from 'react';
import { APP_CODE, supabase } from '../../lib/supabase';

export interface Application {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

// All apps (super users see inactive ones too): this app (VITE_APP_CODE) first, so pages default to it; the rest by name
export const useApplications = () => {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Bumped to refetch
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    supabase.from('applications').select('id, code, name, description, is_active').order('name').then(({ data, error: err }) => {
      if (cancelled) return;
      setLoading(false);
      setError(err ? err.message : null);
      if (!err) {
        const current = (a: Application) => (a.code.toUpperCase() === APP_CODE.toUpperCase() ? 0 : 1);
        // sort is stable, so the name order from the query stays within each group
        setApplications([...(data ?? [])].sort((a, b) => current(a) - current(b)));
      }
    });
    return () => { cancelled = true; };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { applications, loading, error, reload };
};
