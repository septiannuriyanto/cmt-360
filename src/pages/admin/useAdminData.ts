import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

export interface AdminUser {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  full_name: string | null;
  employee_id: string | null;
  company_id: string | null;
  is_super_user: boolean;
  is_default_password: boolean;
}

export interface CompanyOption {
  id: string;
  code: string;
  name: string;
}

// Every account with its profile (admin_list_users checks the caller is a super user)
export const useAdminUsers = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Bumped to refetch
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    supabase.rpc('admin_list_users').then(({ data, error: err }) => {
      if (cancelled) return;
      setLoading(false);
      setError(err ? err.message : null);
      if (!err) setUsers((data ?? []) as AdminUser[]);
    });
    return () => { cancelled = true; };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { users, loading, error, reload };
};

export const useCompanyOptions = () => {
  const [companies, setCompanies] = useState<CompanyOption[]>([]);

  useEffect(() => {
    supabase.from('companies').select('id, code, name').order('name').then(({ data }) => setCompanies(data ?? []));
  }, []);

  return companies;
};

export const formatDateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

interface CatalogRow {
  id: string;
  application_id: string;
  code: string;
  name: string;
}

// Every user's access across apps, for the Users list (super users can read all of it)
export interface AccessOverview {
  memberships: { user_id: string; application_id: string; is_active: boolean }[];
  userRoles: { user_id: string; application_id: string; role_id: string }[];
  userPrivileges: { user_id: string; application_id: string; privilege_id: string }[];
  userPositions: { user_id: string; application_id: string; position_id: string }[];
  roles: CatalogRow[];
  positions: CatalogRow[];
  privileges: CatalogRow[];
  rolePrivileges: { role_id: string; privilege_id: string }[];
}

const PAGE = 1000;

// PostgREST caps a response at 1000 rows; keeps paging until a short page. `order` makes the pages stable.
const fetchAll = async <T,>(table: string, columns: string, order: string[]): Promise<T[]> => {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from(table).select(columns);
    for (const col of order) query = query.order(col);
    const { data, error } = await query.range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return rows;
  }
};

export const useAccessOverview = (version = 0) => {
  const [data, setData] = useState<AccessOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchAll<AccessOverview['memberships'][number]>('user_applications', 'user_id, application_id, is_active', ['user_id', 'application_id']),
      fetchAll<AccessOverview['userRoles'][number]>('user_app_roles', 'user_id, application_id, role_id', ['user_id', 'role_id']),
      fetchAll<AccessOverview['userPrivileges'][number]>('user_app_privileges', 'user_id, application_id, privilege_id', ['user_id', 'privilege_id']),
      fetchAll<AccessOverview['userPositions'][number]>('user_app_positions', 'user_id, application_id, position_id', ['user_id', 'application_id']),
      fetchAll<CatalogRow>('app_roles', 'id, application_id, code, name', ['id']),
      fetchAll<CatalogRow>('app_positions', 'id, application_id, code, name', ['id']),
      fetchAll<CatalogRow>('privileges', 'id, application_id, code, name', ['id']),
      fetchAll<AccessOverview['rolePrivileges'][number]>('app_role_privileges', 'role_id, privilege_id', ['role_id', 'privilege_id']),
    ])
      .then(([memberships, userRoles, userPrivileges, userPositions, roles, positions, privileges, rolePrivileges]) => {
        if (cancelled) return;
        const byCode = (a: CatalogRow, b: CatalogRow) => a.code.localeCompare(b.code);
        setData({ memberships, userRoles, userPrivileges, userPositions, roles: roles.sort(byCode), positions, privileges: privileges.sort(byCode), rolePrivileges });
        setError(null);
      })
      .catch((e: { message: string }) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [version]);

  return { data, error };
};
