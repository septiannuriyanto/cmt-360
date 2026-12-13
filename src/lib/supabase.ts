import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Locally: fill them in .env.local and restart the dev server. Deployed: they are read at build time from .env.production (or the host\'s build variables), so rebuild.');
}

export const supabase = createClient(url, key);

// Identifies this app to the shared database (public.applications.code)
export const APP_CODE = import.meta.env.VITE_APP_CODE || 'CMT360';
