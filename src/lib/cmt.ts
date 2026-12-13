import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

// CMT data lives in the "cmt_360" schema; shared data (profiles, companies, access) stays in public
export const db = supabase.schema('cmt_360');

// public.privileges codes of CMT360 (see supabase/migrations/*_create_cmt_360_schema.sql)
export const PRIV = {
  MANAGE_MASTER: 'MANAGE_MASTER',
  INPUT_OPERATION: 'INPUT_OPERATION',
  INPUT_QHSE: 'INPUT_QHSE',
  INPUT_EVALUATION: 'INPUT_EVALUATION',
  APPROVE_EVALUATION: 'APPROVE_EVALUATION',
} as const;

// ---------------------------------------------------------------- types
export interface Vendor {
  id: string;
  code: string;
  name: string;
  legal_form: string | null;
  business_field: string;
  stakeholder: string | null;
  address: string | null;
  email: string | null;
  director_name: string | null;
  director_phone: string | null;
  akta_no: string | null;
  akta_date: string | null;
  ahu_no: string | null;
  ahu_date: string | null;
  nib: string | null;
  nib_date: string | null;
  kbli: string[];
  npwp: string | null;
  sppkp: string | null;
  bank_name: string | null;
  bank_account: string | null;
  is_active: boolean;
  notes: string | null;
}

export interface Unit {
  id: string;
  vendor_id: string;
  unit_code: string;
  equipment_type: string;
  brand: string | null;
  model: string | null;
  year_made: number | null;
  min_charge_hours: number | null;
  rental_rate: number | null;
  fuel_ratio_target: number | null;
  is_active: boolean;
  notes: string | null;
  vendors?: { code: string; name: string } | null;
}

export interface Contract {
  id: string;
  vendor_id: string;
  contract_no: string;
  start_date: string;
  end_date: string;
  status: 'Active' | 'Expiring' | 'Expired' | 'Upcoming';
  days_left: number;
  vendor_code: string;
  vendor_name: string;
}

export interface ScoreRow {
  vendor_id: string;
  code: string;
  name: string;
  stakeholder: string | null;
  is_active: boolean;
  units: number;
  avg_pa: number | null;
  avg_fuel_deviation: number | null;
  avg_csi: number | null;
  csi_good_count: number;
  avg_ohsap: number | null;
  avg_kplh: number | null;
  avg_csms: number | null;
  cmt_percent: number | null;
  cmt_category: string | null;
  contract_end: string | null;
  commissioning_expired: number;
  commissioning_expiring: number;
  score_360: number | null;
}

export interface Criterion {
  id: string;
  form_code: 'CSI' | 'CMT';
  code: string;
  aspect: string;
  title: string;
  levels: Record<string, string>;
  weight: number;
  sort_order: number;
}

export interface Evaluation {
  id: string;
  form_code: 'CSI' | 'CMT';
  vendor_id: string;
  period_start: string;
  period_end: string;
  evaluator_name: string | null;
  evaluator_position: string | null;
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED';
  percent: number | null;
  category: string | null;
  grade: string | null;
  recommendation: string | null;
  notes: string | null;
  vendors?: { code: string; name: string } | null;
}

// ---------------------------------------------------------------- formatting
const nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
export const fmt = (v: number | string | null | undefined, digits = 1) =>
  v === null || v === undefined || v === '' ? '—' : (digits === 2 ? nf2 : nf1).format(Number(v));
export const pct = (v: number | string | null | undefined) => (v === null || v === undefined ? '—' : `${fmt(v)}%`);
export const rupiah = (v: number | null | undefined) =>
  v === null || v === undefined ? '—' : new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(v);

const dateFmt = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
export const fmtDate = (iso: string | null | undefined) => (iso ? dateFmt.format(new Date(`${iso.slice(0, 10)}T00:00:00`)) : '—');

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const MONTHS_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// 'YYYY-MM' <-> first day of month
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const periodOf = (key: string) => `${key}-01`;
export const periodLabel = (iso: string) => {
  const [y, m] = iso.split('-');
  return `${MONTHS_LONG[Number(m) - 1]} ${y}`;
};
export const lastDayOf = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

// ---------------------------------------------------------------- scoring (mirrors cmt_360.category_for / grade_for)
export const categoryFor = (p: number | null) => (p === null ? null : p < 41 ? 'Buruk' : p < 60 ? 'Kurang' : p < 80 ? 'Sedang' : 'Baik');
export const gradeFor = (p: number | null) => (p === null ? null : p >= 85 ? 'A' : p >= 75 ? 'B' : p >= 60 ? 'C' : 'D');

export const CATEGORY_COLOR: Record<string, string> = {
  Baik: '#10b981',
  Sedang: '#a855f7',
  Kurang: '#f59e0b',
  Buruk: '#ef4444',
};

// Color for a 0-100 achievement against a target
export const toneFor = (v: number | null | undefined, good = 85, warn = 65) =>
  v === null || v === undefined ? 'var(--text-color)' : v >= good ? '#059669' : v >= warn ? '#d97706' : '#dc2626';

// Fuel deviation vs contract target: at or below target is good
export const fuelTone = (dev: number | null | undefined) =>
  dev === null || dev === undefined ? 'var(--text-color)' : dev <= 0 ? '#059669' : dev <= 5 ? '#d97706' : '#dc2626';

// ---------------------------------------------------------------- data hook
export function useQuery<T>(fn: () => PromiseLike<{ data: T | null; error: { message: string } | null }>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve(fn()).then(({ data: d, error: e }) => {
      if (cancelled) return;
      setError(e ? e.message : null);
      if (!e) setData(d);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { data, error, reload, setData };
}

// Empty strings from inputs become null; numeric inputs become numbers
export const toNum = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
export const toText = (v: string) => (v.trim() === '' ? null : v.trim());

// ---------------------------------------------------------------- master-data helpers shared by pages
export const EQUIPMENT_TYPES = ['Dump Truck', 'Excavator', 'Bulldozer', 'Compactor', 'Water Truck', 'Wheel Loader', 'Motor Grader', 'Lowboy', 'Crane', 'Light Vehicle', 'Lainnya'];
export const MAX_UNIT_AGE = 5; // years, per CMT parameter II.1
export const unitAge = (year: number | null) => (year ? new Date().getFullYear() - year : null);

export const useVendorOptions = () => {
  const { data } = useQuery<{ id: string; code: string; name: string }[]>(() => db.from('vendors').select('id, code, name').eq('is_active', true).order('name'));
  return data ?? [];
};

const REQUIRED_KBLI = ['77395', '78101'];
export const kbliStatus = (kbli: string[]) => {
  const n = REQUIRED_KBLI.filter((k) => kbli.includes(k)).length;
  return n === 2 ? { tone: 'green' as const, label: 'KBLI lengkap' } : n === 1 ? { tone: 'amber' as const, label: '1 dari 2 KBLI' } : { tone: 'gray' as const, label: 'KBLI belum sesuai' };
};
