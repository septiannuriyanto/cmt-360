# CMT 360

Contractor Management Tool untuk vendor lokal MIFA: monitoring dan input data kinerja kontraktor alat berat
dalam satu dashboard (pengganti workbook Excel PA/CSI/Fuel, QHSE, Database Vendor Lokal dan parameter
evaluasi CMT).

Dibangun dari basis yang sama dengan [Freon](../freon) dan [Matrix](../matrix_web) (layout, sign-in, model
akses, halaman admin), dengan palet ungu / pink / maroon.

- Backend: Supabase project **mifa-projects**. Data CMT di schema `cmt_360`; data bersama (profiles,
  companies, akses, role, privilege) di `public`, dikelola dari repo Freon.
- App code: `CMT360` (`VITE_APP_CODE`); login hanya untuk user yang punya akses ke CMT360.

## Halaman

| Path | Isi |
|---|---|
| `/` | Landing |
| `/login` | Masuk dengan email atau Employee ID |
| `/dashboard/overview` | Dashboard 360: skor 360, KPI, tren PA / CSI / OHSAP, scorecard vendor, kontrak & commissioning yang akan habis |
| `/dashboard/vendors`, `/vendors/:id` | Database vendor (legalitas, KBLI, NIB RBA), detail 360 per vendor: kontrak, unit, PJO & training, evaluasi |
| `/dashboard/units` | Unit alat berat: umur alat, fuel index kontrak, harga sewa |
| `/dashboard/operation` | Input bulanan Operation: PA, HM, fuel, breakdown unschedule, P2H, rekonsiliasi time sheet (fuel ratio & deviasi dihitung langsung) |
| `/dashboard/qhse` | Input bulanan QHSE: OHSAP (6 komponen), KPLH, CSMS, Hai doc, insiden, limbah B3 |
| `/dashboard/commissioning` | Commissioning unit, status Valid / Expiring (≤ 30 hari) / Expired |
| `/dashboard/spip` | Sarana, Prasarana, Instalasi, Peralatan: pemeliharaan & uji kelayakan |
| `/dashboard/evaluations` | Evaluasi CSI (bulanan) & CMT (MFA-FM-CMT-001): nilai 1-4 per parameter, persen, kategori, rekomendasi, approve |
| `/dashboard/admin/*` | Super user: companies, applications, privileges, users |

## Database (`supabase/`)

- `migrations/20261213090000_create_cmt_360_schema.sql`: registrasi app `CMT360`, role & privilege, schema
  `cmt_360` (vendors, contracts, units, personnel, unit_monthly, qhse_monthly, spip_records, commissionings,
  evaluation_forms, criteria, evaluations, evaluation_scores), view, fungsi `vendor_scorecard`,
  `save_evaluation`, `approve_evaluation`, dan RLS.
- `migrations/20261213091000_cmt_360_criteria.sql`: parameter evaluasi CMT (13) dan CSI (10).
- `seed/cmt_360_seed.sql` (tidak di-commit, repo publik): data dari workbook Excel, dibuat oleh `scripts/import_excel.py`. Data rekening,
  NPWP, NIK, no HP dan email sengaja tidak diekspor.

Role → privilege:

| Role | MANAGE_MASTER | INPUT_OPERATION | INPUT_QHSE | INPUT_EVALUATION | APPROVE_EVALUATION |
|---|---|---|---|---|---|
| CMT_ADMIN | ✓ | ✓ | ✓ | ✓ | ✓ |
| CMT_EVALUATOR | | | | ✓ | |
| OPERATION | | ✓ | | | |
| QHSE | | | ✓ | | |
| VIEWER | | | | | |

Penilaian: 1 Buruk, 2 Kurang, 3 Sedang, 4 Baik, N/A tidak dihitung. Persen = Σ skor / (4 × parameter dinilai).
Kategori: < 41% Buruk, < 60% Kurang, < 80% Sedang, ≥ 80% Baik. Predikat CSI: A ≥ 85, B ≥ 75, C ≥ 60, D.
Skor 360 = rata-rata PA, CSI, OHSAP, KPLH, CSMS dan skor fuel (100 − 2 × deviasi di atas target).

### Menerapkan ke mifa-projects

```sh
supabase link --project-ref dgnzbsikstiqyrrpgjsx
supabase db push                                  # dua migration di atas
psql "$SUPABASE_DB_URL" -f supabase/seed/cmt_360_seed.sql   # opsional: data dari Excel
```

Lalu di Supabase Dashboard → Project Settings → Data API → **Exposed schemas**, tambahkan `cmt_360`. Beri user
akses ke aplikasi CMT 360 dan role-nya dari halaman Admin (super user).

### Import ulang dari Excel

```sh
python3 -m pip install openpyxl
python3 scripts/import_excel.py --dir ~/Downloads --year 2026 > supabase/seed/cmt_360_seed.sql
```

## Setup

```sh
cp .env.example .env.local   # VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_APP_CODE=CMT360
pnpm install
pnpm dev
```

```sh
pnpm build      # type-check dan build ke dist/ (memakai .env.production)
pnpm lint
npx wrangler deploy   # Cloudflare Workers, static assets (wrangler.jsonc)
```

## Warna

Variabel brand di `src/index.css` (`--dark-green` berisi maroon brand `#8a1538`, `--brand-purple`,
`--brand-pink`) dan `src/styles/public.css` (`--brand`, `--brand-2`, `--accent`): maroon `#8A1538` →
plum `#2A0A1F`, ungu `#7E22CE`, aksen pink `#F9A8D4` / `#EC4899`.
