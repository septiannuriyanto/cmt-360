-- CMT 360: Contractor Management Tool for MIFA's local vendors (vendor lokal alat berat).
-- Shared master data (profiles, companies, app access, roles, privileges) lives in `public`
-- (managed from the Freon repo); everything CMT-specific lives in the `cmt_360` schema.
--
-- Sources this schema models (Excel workbooks used today):
--   Database Vendor Lokal          -> vendors, contracts, units, personnel
--   PA, CSI, Fuel rasio (Opr)      -> unit_monthly (PA, HM, fuel), evaluations (form CSI)
--   OHSAP, KPLH, CSMS, SPIP, Comm. -> qhse_monthly, spip_records, commissionings
--   parameter evaluasi vendor (CMT)-> criteria + evaluations (form CMT, MFA-FM-CMT-001)
--
-- After applying: add `cmt_360` to Supabase Dashboard -> Project Settings -> Data API -> Exposed schemas.

-- ---------------------------------------------------------------------------
-- App registry, roles and privileges (public)
-- ---------------------------------------------------------------------------
insert into public.applications (code, name, description)
select 'CMT360', 'CMT 360', 'Contractor Management Tool: monitoring & evaluasi vendor lokal'
where not exists (select 1 from public.applications where code = 'CMT360');

--   Role            MANAGE_MASTER  INPUT_OPERATION  INPUT_QHSE  INPUT_EVALUATION  APPROVE_EVALUATION
--   CMT_ADMIN            x               x              x              x                  x
--   CMT_EVALUATOR                                                      x
--   OPERATION                            x
--   QHSE                                                x
--   VIEWER          (read only)
with app as (select id from public.applications where code = 'CMT360')
insert into public.app_roles (application_id, code, name, description)
select app.id, r.code, r.name, r.description
from app, (values
  ('CMT_ADMIN',     'CMT Admin',     'Kelola master vendor, kontrak, unit; semua input; approve evaluasi'),
  ('CMT_EVALUATOR', 'CMT Evaluator', 'Mengisi evaluasi kinerja kontraktor (MFA-FM-CMT-001)'),
  ('OPERATION',     'Operation',     'Input PA, HM, fuel dan survey CSI'),
  ('QHSE',          'QHSE',          'Input OHSAP, KPLH, CSMS, SPIP dan commissioning'),
  ('VIEWER',        'Viewer',        'Hanya melihat dashboard dan data')
) as r(code, name, description)
on conflict (application_id, code) do nothing;

with app as (select id from public.applications where code = 'CMT360')
insert into public.privileges (application_id, code, name, description)
select app.id, p.code, p.name, p.description
from app, (values
  ('MANAGE_MASTER',      'Manage Master Data', 'Tambah/ubah vendor, kontrak, unit dan personel'),
  ('INPUT_OPERATION',    'Input Operation',    'Input PA, HM, fuel bulanan dan survey CSI'),
  ('INPUT_QHSE',         'Input QHSE',         'Input OHSAP, KPLH, CSMS, SPIP, commissioning'),
  ('INPUT_EVALUATION',   'Input Evaluation',   'Mengisi evaluasi kinerja kontraktor (CMT)'),
  ('APPROVE_EVALUATION', 'Approve Evaluation', 'Menyetujui evaluasi CSI / CMT')
) as p(code, name, description)
on conflict (application_id, code) do nothing;

insert into public.app_role_privileges (role_id, privilege_id, application_id)
select r.id, p.id, r.application_id
from (values
  ('CMT_ADMIN', 'MANAGE_MASTER'), ('CMT_ADMIN', 'INPUT_OPERATION'), ('CMT_ADMIN', 'INPUT_QHSE'),
  ('CMT_ADMIN', 'INPUT_EVALUATION'), ('CMT_ADMIN', 'APPROVE_EVALUATION'),
  ('CMT_EVALUATOR', 'INPUT_EVALUATION'),
  ('OPERATION', 'INPUT_OPERATION'),
  ('QHSE', 'INPUT_QHSE')
) as m(role_code, privilege_code)
join public.applications a on a.code = 'CMT360'
join public.app_roles r on r.application_id = a.id and r.code = m.role_code
join public.privileges p on p.application_id = a.id and p.code = m.privilege_code
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------
create schema if not exists cmt_360;
grant usage on schema cmt_360 to authenticated, service_role;

-- Short helpers for RLS
create function cmt_360.is_member()
returns boolean language sql stable security invoker set search_path = ''
as $$ select public.has_app_access('CMT360') $$;

create function cmt_360.can(p_privilege text)
returns boolean language sql stable security invoker set search_path = ''
as $$ select public.has_app_access('CMT360') and (public.is_super_user() or public.has_privilege('CMT360', p_privilege)) $$;

-- First day of the month: every monthly table keys on it
create function cmt_360.month_start(d date)
returns date language sql immutable set search_path = ''
as $$ select date_trunc('month', d)::date $$;

-- ---------------------------------------------------------------------------
-- Master: vendors, contracts, units, personnel
-- ---------------------------------------------------------------------------
create table cmt_360.vendors (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique check (code = upper(code)),  -- e.g. PS, PCB, BM, KBA
  name            text not null,
  legal_form      text check (legal_form in ('PT', 'CV', 'BUMG', 'Koperasi', 'Lainnya')),
  business_field  text not null default 'Sewa Alat Berat',            -- Bidang usaha / pekerjaan
  stakeholder     text,                                               -- Desa / stakeholder lingkar tambang
  company_id      uuid references public.companies (id),              -- optional link to the shared company
  address         text,
  email           text,
  director_name   text,
  director_phone  text,
  -- Legalitas & perizinan
  akta_no         text,
  akta_date       date,
  ahu_no          text,
  ahu_date        date,
  nib             text,                                               -- NIB RBA
  nib_date        date,
  kbli            text[] not null default '{}',                       -- required for the job: 77395 & 78101
  npwp            text,
  sppkp           text,
  bank_name       text,
  bank_account    text,
  is_active       boolean not null default true,
  notes           text,
  created_by      uuid default auth.uid() references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table cmt_360.contracts (
  id              uuid primary key default gen_random_uuid(),
  vendor_id       uuid not null references cmt_360.vendors (id) on delete cascade,
  contract_no     text not null unique,                               -- e.g. No. 0242/PPPAB-MIFA/LGLMDB/XII/2025
  document_type   text not null default 'Kontrak',
  start_date      date not null,
  end_date        date not null,
  issued_date     date,                                               -- Tanggal terbit
  picked_up_date  date,                                               -- Tanggal pengambilan
  signed_date     date,                                               -- Sirkulasi tanda tangan
  signatory       text,                                               -- Direktur penandatangan
  fuel_ratio_tolerance_pct numeric(5,2) not null default 0,           -- allowed deviation over unit target
  pa_target_pct   numeric(5,2) not null default 85,                   -- PA in contract (85%)
  payment_term_days integer not null default 60,
  notes           text,
  created_by      uuid default auth.uid() references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (end_date >= start_date)
);
create index contracts_vendor_idx on cmt_360.contracts (vendor_id, end_date desc);

create table cmt_360.units (
  id                uuid primary key default gen_random_uuid(),
  vendor_id         uuid not null references cmt_360.vendors (id) on delete cascade,
  contract_id       uuid references cmt_360.contracts (id) on delete set null,
  unit_code         text not null unique,                             -- e.g. PS-DT01, PB-EXC01
  equipment_type    text not null,                                    -- Dump Truck, Excavator, Buldozer, ...
  brand             text,
  model             text,                                             -- e.g. 20T PS 220, D320, SV526D
  year_made         integer check (year_made between 1970 and 2100),
  min_charge_hours  numeric(8,2),
  rental_rate       numeric(14,2),                                    -- Harga sewa / jam
  fuel_ratio_target numeric(8,2),                                     -- Fuel index liter / HM (contract)
  is_active         boolean not null default true,
  notes             text,
  created_by        uuid default auth.uid() references auth.users (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index units_vendor_idx on cmt_360.units (vendor_id);

create table cmt_360.personnel (
  id              uuid primary key default gen_random_uuid(),
  vendor_id       uuid not null references cmt_360.vendors (id) on delete cascade,
  name            text not null,
  position        text not null default 'PJO',                        -- PJO, Pengawas, Mekanik, ...
  phone           text,
  pop_cert_no     text,                                               -- Sertifikat POP (Pengawas Operasional Pertama)
  pop_expiry      date,
  -- Training mandatory: {"apd":true,"p3k":true,"fatigue":false,"ikk":..,"darurat_apar":..,"manajemen_risiko":..}
  trainings       jsonb not null default '{}'::jsonb,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index personnel_vendor_idx on cmt_360.personnel (vendor_id);

-- ---------------------------------------------------------------------------
-- Monthly monitoring
-- ---------------------------------------------------------------------------

-- Operation: physical availability, hour meter and fuel per unit per month
create table cmt_360.unit_monthly (
  id                     uuid primary key default gen_random_uuid(),
  unit_id                uuid not null references cmt_360.units (id) on delete cascade,
  period                 date not null check (period = date_trunc('month', period)::date),
  working_hours          numeric(8,2),
  standby_hours          numeric(8,2),
  breakdown_hours        numeric(8,2),
  pa_pct                 numeric(5,2) check (pa_pct between 0 and 100),
  hm                     numeric(10,2) check (hm >= 0),                -- hour meter worked
  fuel_liters            numeric(12,2) check (fuel_liters >= 0),
  fuel_ratio             numeric(10,3) generated always as (case when hm > 0 then fuel_liters / hm end) stored,
  unscheduled_breakdowns integer not null default 0 check (unscheduled_breakdowns >= 0),
  p2h_days               integer check (p2h_days between 0 and 31),    -- Laporan P2H
  timesheet_recon_days   integer check (timesheet_recon_days >= 0),    -- Rekonsiliasi time sheet (hari)
  notes                  text,
  created_by             uuid default auth.uid() references auth.users (id),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (unit_id, period)
);
create index unit_monthly_period_idx on cmt_360.unit_monthly (period);

-- QHSE: OHSAP components, KPLH, CSMS, limbah B3, Hai doc per vendor per month (0-100 %)
create table cmt_360.qhse_monthly (
  id                 uuid primary key default gen_random_uuid(),
  vendor_id          uuid not null references cmt_360.vendors (id) on delete cascade,
  period             date not null check (period = date_trunc('month', period)::date),
  ohsap_inspection   numeric(5,2) check (ohsap_inspection between 0 and 100),
  ohsap_ohs_talk     numeric(5,2) check (ohsap_ohs_talk between 0 and 100),
  ohsap_hazob        numeric(5,2) check (ohsap_hazob between 0 and 100),
  ohsap_sport        numeric(5,2) check (ohsap_sport between 0 and 100),
  ohsap_wellness     numeric(5,2) check (ohsap_wellness between 0 and 100),
  ohsap_jaga         numeric(5,2) check (ohsap_jaga between 0 and 100),
  kplh_pct           numeric(5,2) check (kplh_pct between 0 and 100),   -- kehadiran / pencapaian KPLH
  csms_submitted_on  date,                                              -- due on the 27th
  csms_pct           numeric(5,2) check (csms_pct between 0 and 100),
  b3_waste_submitted boolean,                                           -- penyerahan limbah B3
  hai_doc_pct        numeric(5,2) check (hai_doc_pct between 0 and 100),
  incidents          integer not null default 0 check (incidents >= 0),
  notes              text,
  created_by         uuid default auth.uid() references auth.users (id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (vendor_id, period)
);
create index qhse_monthly_period_idx on cmt_360.qhse_monthly (period);

-- SPIP: Sarana, Prasarana, Instalasi dan Peralatan (Kepmen ESDM 1827) with maintenance & fit-for-use tests
create table cmt_360.spip_records (
  id                    uuid primary key default gen_random_uuid(),
  vendor_id             uuid references cmt_360.vendors (id) on delete cascade,  -- null: MIFA-owned
  owner_name            text,                                                 -- Perusahaan / divisi
  category              text not null check (category in ('Sarana', 'Prasarana', 'Instalasi', 'Peralatan')),
  sub_category          text,                                                 -- e.g. Light Vehicle, Alat Berat
  spip_type             text,                                                 -- e.g. Pickup 4x2, Ambulance
  spip_code             text not null,                                        -- Nama / ID SPIP
  brand                 text,
  model                 text,
  location              text,
  pic_company           text,
  pic_division          text,
  pic_name              text,
  sop                   text,
  last_status           text,                                                 -- Ready / Breakdown / ...
  maintenance_period    text,                                                 -- Harian / Mingguan / Bulanan / per 250 HM ...
  maintenance_scheduled date,
  maintenance_actual    date,
  maintenance_result    text,
  maintenance_components text,
  maintenance_notes     text,
  next_maintenance      date,
  record_url            text,
  test_scheduled        date,
  test_date             date,
  test_result           text check (test_result in ('Layak', 'Tidak Layak')),
  created_by            uuid default auth.uid() references auth.users (id),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index spip_vendor_idx on cmt_360.spip_records (vendor_id);

-- Commissioning of units (No Reg sticker), valid until expiry
create table cmt_360.commissionings (
  id              uuid primary key default gen_random_uuid(),
  unit_id         uuid references cmt_360.units (id) on delete set null,
  vendor_id       uuid references cmt_360.vendors (id) on delete cascade,
  owner_name      text,                                               -- Perusahaan (when not a registered vendor)
  user_name       text,                                               -- USER of the unit
  unit_type       text not null,                                      -- Light Vehicle, Dump Truck, ...
  reg_no          text not null,                                      -- No Reg, e.g. HJR-DT-06
  inspection_date date not null,
  expiry_date     date not null,
  inspector       text,
  notes           text,
  created_by      uuid default auth.uid() references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (expiry_date >= inspection_date)
);
create index commissionings_expiry_idx on cmt_360.commissionings (expiry_date);
create index commissionings_vendor_idx on cmt_360.commissionings (vendor_id);

-- ---------------------------------------------------------------------------
-- Evaluations: CSI (survey kepuasan, Operation) and CMT (evaluasi kinerja kontraktor)
-- Scores 1 = Buruk, 2 = Kurang, 3 = Sedang, 4 = Baik, null = N/A.
-- Percent = sum(score) / (4 x scored items). Category: <41 Buruk, <60 Kurang, <80 Sedang, else Baik.
-- CSI grade: >=85 A, >=75 B, >=60 C, else D.
-- ---------------------------------------------------------------------------
create table cmt_360.evaluation_forms (
  code         text primary key check (code in ('CSI', 'CMT')),
  name         text not null,
  form_no      text,
  description  text
);

create table cmt_360.criteria (
  id          uuid primary key default gen_random_uuid(),
  form_code   text not null references cmt_360.evaluation_forms (code),
  code        text not null,                                         -- I.1, II.2, ...
  aspect      text not null,                                         -- Aspek Legalitas & Administrasi, ...
  title       text not null,
  levels      jsonb not null,                                        -- {"1":"..","2":"..","3":"..","4":".."}
  weight      numeric(6,3) not null default 1 check (weight > 0),
  sort_order  integer not null,
  is_active   boolean not null default true,
  unique (form_code, code, title)
);

create table cmt_360.evaluations (
  id                  uuid primary key default gen_random_uuid(),
  form_code           text not null references cmt_360.evaluation_forms (code),
  vendor_id           uuid not null references cmt_360.vendors (id) on delete cascade,
  period_start        date not null,
  period_end          date not null,
  evaluator_name      text,
  evaluator_position  text,
  status              text not null default 'DRAFT' check (status in ('DRAFT', 'SUBMITTED', 'APPROVED')),
  score_total         numeric(8,2),
  score_max           numeric(8,2),
  percent             numeric(5,2),
  category            text check (category in ('Buruk', 'Kurang', 'Sedang', 'Baik')),
  grade               text check (grade in ('A', 'B', 'C', 'D')),
  recommendation      text,
  notes               text,
  created_by          uuid default auth.uid() references auth.users (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  approved_by         uuid references auth.users (id),
  approved_at         timestamptz,
  check (period_end >= period_start)
);
create index evaluations_vendor_idx on cmt_360.evaluations (vendor_id, form_code, period_end desc);

create table cmt_360.evaluation_scores (
  evaluation_id  uuid not null references cmt_360.evaluations (id) on delete cascade,
  criterion_id   uuid not null references cmt_360.criteria (id),
  score          smallint check (score between 1 and 4),              -- null = N/A
  remark         text,
  primary key (evaluation_id, criterion_id)
);

create function cmt_360.category_for(p_percent numeric)
returns text language sql immutable set search_path = ''
as $$
  select case
    when p_percent is null then null
    when p_percent < 41 then 'Buruk'
    when p_percent < 60 then 'Kurang'
    when p_percent < 80 then 'Sedang'
    else 'Baik' end
$$;

create function cmt_360.grade_for(p_percent numeric)
returns text language sql immutable set search_path = ''
as $$
  select case
    when p_percent is null then null
    when p_percent >= 85 then 'A'
    when p_percent >= 75 then 'B'
    when p_percent >= 60 then 'C'
    else 'D' end
$$;

create function cmt_360.recommendation_for(p_category text)
returns text language sql immutable set search_path = ''
as $$
  select case p_category
    when 'Baik'   then 'Diberikan apresiasi dan piagam penghargaan'
    when 'Sedang' then 'Pembinaan dan monitoring berkala'
    when 'Kurang' then 'Surat peringatan dan rencana perbaikan (corrective action plan)'
    when 'Buruk'  then 'Evaluasi kontrak / dipertimbangkan tidak diperpanjang'
  end
$$;

-- Keeps an evaluation's totals in step with its scores
create function cmt_360.recalc_evaluation(p_evaluation_id uuid)
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  v_total numeric;
  v_max   numeric;
  v_pct   numeric;
  v_cat   text;
begin
  select sum(s.score * c.weight), sum(4 * c.weight)
    into v_total, v_max
  from cmt_360.evaluation_scores s
  join cmt_360.criteria c on c.id = s.criterion_id
  where s.evaluation_id = p_evaluation_id and s.score is not null;

  v_pct := case when v_max > 0 then round(v_total / v_max * 100, 2) end;
  v_cat := cmt_360.category_for(v_pct);

  update cmt_360.evaluations e
  set score_total = v_total,
      score_max = v_max,
      percent = v_pct,
      category = v_cat,
      grade = cmt_360.grade_for(v_pct),
      recommendation = coalesce(nullif(e.recommendation, cmt_360.recommendation_for(e.category)), cmt_360.recommendation_for(v_cat))
  where e.id = p_evaluation_id;
end;
$$;

create function cmt_360.evaluation_scores_changed()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  perform cmt_360.recalc_evaluation(coalesce(new.evaluation_id, old.evaluation_id));
  return null;
end;
$$;

create trigger evaluation_scores_recalc
after insert or update or delete on cmt_360.evaluation_scores
for each row execute function cmt_360.evaluation_scores_changed();

-- Saves an evaluation and all its scores in one call.
-- p_scores: [{"criterion_id": "...", "score": 1..4 | null, "remark": "..."}]
create function cmt_360.save_evaluation(
  p_id uuid,
  p_form_code text,
  p_vendor_id uuid,
  p_period_start date,
  p_period_end date,
  p_evaluator_name text,
  p_evaluator_position text,
  p_notes text,
  p_submit boolean,
  p_scores jsonb
)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  if v_id is null then
    insert into cmt_360.evaluations (form_code, vendor_id, period_start, period_end, evaluator_name, evaluator_position, notes, status)
    values (p_form_code, p_vendor_id, p_period_start, p_period_end, p_evaluator_name, p_evaluator_position, p_notes,
            case when p_submit then 'SUBMITTED' else 'DRAFT' end)
    returning id into v_id;
  else
    update cmt_360.evaluations
    set vendor_id = p_vendor_id, period_start = p_period_start, period_end = p_period_end,
        evaluator_name = p_evaluator_name, evaluator_position = p_evaluator_position, notes = p_notes,
        status = case when p_submit then 'SUBMITTED' else status end
    where id = v_id and status <> 'APPROVED';
    if not found then
      raise exception 'Evaluasi tidak ditemukan atau sudah di-approve';
    end if;
    delete from cmt_360.evaluation_scores where evaluation_id = v_id;
  end if;

  insert into cmt_360.evaluation_scores (evaluation_id, criterion_id, score, remark)
  select v_id, (s->>'criterion_id')::uuid, nullif(s->>'score', '')::smallint, nullif(s->>'remark', '')
  from jsonb_array_elements(coalesce(p_scores, '[]'::jsonb)) s;

  perform cmt_360.recalc_evaluation(v_id);
  return v_id;
end;
$$;

create function cmt_360.approve_evaluation(p_id uuid)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not cmt_360.can('APPROVE_EVALUATION') then
    raise exception 'Tidak punya akses approve evaluasi';
  end if;
  update cmt_360.evaluations
  set status = 'APPROVED', approved_by = (select auth.uid()), approved_at = now()
  where id = p_id and status = 'SUBMITTED';
  if not found then
    raise exception 'Hanya evaluasi berstatus SUBMITTED yang bisa di-approve';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['vendors','contracts','units','personnel','unit_monthly','qhse_monthly','spip_records','commissionings','evaluations']
  loop
    execute format('create trigger set_%1$s_updated_at before update on cmt_360.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Views (security_invoker: RLS of the base tables applies)
-- ---------------------------------------------------------------------------
create view cmt_360.v_contracts with (security_invoker = true) as
select c.*, v.code as vendor_code, v.name as vendor_name,
  case
    when c.end_date < current_date then 'Expired'
    when c.end_date <= current_date + 60 then 'Expiring'
    when c.start_date > current_date then 'Upcoming'
    else 'Active'
  end as status,
  (c.end_date - current_date) as days_left
from cmt_360.contracts c
join cmt_360.vendors v on v.id = c.vendor_id;

create view cmt_360.v_commissionings with (security_invoker = true) as
select c.*, v.code as vendor_code, coalesce(v.name, c.owner_name) as company_name, u.unit_code,
  case
    when c.expiry_date < current_date then 'Expired'
    when c.expiry_date <= current_date + 30 then 'Expiring'
    else 'Valid'
  end as status,
  (c.expiry_date - current_date) as days_left
from cmt_360.commissionings c
left join cmt_360.vendors v on v.id = c.vendor_id
left join cmt_360.units u on u.id = c.unit_id;

create view cmt_360.v_unit_monthly with (security_invoker = true) as
select m.*, u.unit_code, u.equipment_type, u.fuel_ratio_target, u.vendor_id, v.code as vendor_code, v.name as vendor_name,
  case when u.fuel_ratio_target > 0 and m.fuel_ratio is not null
    then round((m.fuel_ratio - u.fuel_ratio_target) / u.fuel_ratio_target * 100, 2) end as fuel_deviation_pct
from cmt_360.unit_monthly m
join cmt_360.units u on u.id = m.unit_id
join cmt_360.vendors v on v.id = u.vendor_id;

create view cmt_360.v_qhse_monthly with (security_invoker = true) as
select q.*, v.code as vendor_code, v.name as vendor_name,
  (select round(avg(x), 2) from unnest(array[q.ohsap_inspection, q.ohsap_ohs_talk, q.ohsap_hazob,
                                             q.ohsap_sport, q.ohsap_wellness, q.ohsap_jaga]) x) as ohsap_pct,
  case when q.csms_submitted_on is null then null
       else (q.csms_submitted_on - (q.period + 26)) end as csms_days_late   -- due on the 27th
from cmt_360.qhse_monthly q
join cmt_360.vendors v on v.id = q.vendor_id;

-- One row per vendor for a year: the 360 scorecard on the dashboard
create function cmt_360.vendor_scorecard(p_year integer default extract(year from current_date)::int)
returns table (
  vendor_id uuid, code text, name text, stakeholder text, is_active boolean,
  units integer, avg_pa numeric, avg_fuel_deviation numeric,
  avg_csi numeric, csi_good_count integer, avg_ohsap numeric, avg_kplh numeric, avg_csms numeric,
  cmt_percent numeric, cmt_category text, contract_end date,
  commissioning_expired integer, commissioning_expiring integer, score_360 numeric
)
language sql stable security invoker set search_path = ''
as $$
  with yr as (select make_date(p_year, 1, 1) as y0, make_date(p_year, 12, 31) as y1),
  um as (
    select u.vendor_id, round(avg(m.pa_pct), 2) as avg_pa, round(avg(m.fuel_deviation_pct), 2) as avg_fuel_dev
    from cmt_360.v_unit_monthly m join cmt_360.units u on u.id = m.unit_id, yr
    where m.period between yr.y0 and yr.y1 group by u.vendor_id
  ),
  q as (
    select vendor_id, round(avg(ohsap_pct), 2) as avg_ohsap, round(avg(kplh_pct), 2) as avg_kplh, round(avg(csms_pct), 2) as avg_csms
    from cmt_360.v_qhse_monthly, yr where period between yr.y0 and yr.y1 group by vendor_id
  ),
  csi as (
    select vendor_id, round(avg(percent), 2) as avg_csi, count(*) filter (where category = 'Baik')::int as good
    from cmt_360.evaluations, yr
    where form_code = 'CSI' and status <> 'DRAFT' and period_end between yr.y0 and yr.y1 group by vendor_id
  ),
  cmt as (
    select distinct on (vendor_id) vendor_id, percent, category
    from cmt_360.evaluations
    where form_code = 'CMT' and status <> 'DRAFT'
    order by vendor_id, period_end desc
  ),
  com as (
    select vendor_id,
      count(*) filter (where expiry_date < current_date)::int as expired,
      count(*) filter (where expiry_date between current_date and current_date + 30)::int as expiring
    from (select distinct on (reg_no) vendor_id, expiry_date from cmt_360.commissionings order by reg_no, expiry_date desc) c
    group by vendor_id
  )
  select v.id, v.code, v.name, v.stakeholder, v.is_active,
    (select count(*)::int from cmt_360.units u where u.vendor_id = v.id and u.is_active),
    um.avg_pa, um.avg_fuel_dev, csi.avg_csi, coalesce(csi.good, 0), q.avg_ohsap, q.avg_kplh, q.avg_csms,
    cmt.percent, cmt.category,
    (select max(c.end_date) from cmt_360.contracts c where c.vendor_id = v.id),
    coalesce(com.expired, 0), coalesce(com.expiring, 0),
    -- 360 score: equal-weight average of whatever is available (PA, CSI, OHSAP, KPLH, CSMS, fuel)
    (select round(avg(x), 2) from unnest(array[
      um.avg_pa, csi.avg_csi, q.avg_ohsap, q.avg_kplh, q.avg_csms,
      case when um.avg_fuel_dev is not null then greatest(0, 100 - greatest(um.avg_fuel_dev, 0) * 2) end
    ]) x)
  from cmt_360.vendors v
  left join um on um.vendor_id = v.id
  left join q on q.vendor_id = v.id
  left join csi on csi.vendor_id = v.id
  left join cmt on cmt.vendor_id = v.id
  left join com on com.vendor_id = v.id
  order by v.name
$$;

-- ---------------------------------------------------------------------------
-- Grants & RLS
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema cmt_360 to authenticated;
grant all on all tables in schema cmt_360 to service_role;
grant execute on all functions in schema cmt_360 to authenticated;
revoke execute on all functions in schema cmt_360 from anon, public;

do $$
declare
  t text;
  rules constant text[][] := array[
    -- table,               privilege that may write it
    array['vendors',           'MANAGE_MASTER'],
    array['contracts',         'MANAGE_MASTER'],
    array['units',             'MANAGE_MASTER'],
    array['personnel',         'MANAGE_MASTER'],
    array['unit_monthly',      'INPUT_OPERATION'],
    array['qhse_monthly',      'INPUT_QHSE'],
    array['spip_records',      'INPUT_QHSE'],
    array['commissionings',    'INPUT_QHSE'],
    array['criteria',          'MANAGE_MASTER'],
    array['evaluation_forms',  'MANAGE_MASTER']
  ];
  i int;
begin
  for i in 1 .. array_length(rules, 1) loop
    t := rules[i][1];
    execute format('alter table cmt_360.%I enable row level security', t);
    execute format('create policy "CMT members can view" on cmt_360.%I for select to authenticated using ((select cmt_360.is_member()))', t);
    execute format('create policy "Writers can insert" on cmt_360.%I for insert to authenticated with check ((select cmt_360.can(%L)))', t, rules[i][2]);
    execute format('create policy "Writers can update" on cmt_360.%I for update to authenticated using ((select cmt_360.can(%L))) with check ((select cmt_360.can(%L)))', t, rules[i][2], rules[i][2]);
    execute format('create policy "Writers can delete" on cmt_360.%I for delete to authenticated using ((select cmt_360.can(%L)))', t, rules[i][2]);
  end loop;
end $$;

-- Evaluations: CSI is filled by Operation, CMT by evaluators; approved ones are locked
create function cmt_360.can_input_form(p_form_code text)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select case p_form_code
    when 'CSI' then cmt_360.can('INPUT_OPERATION')
    when 'CMT' then cmt_360.can('INPUT_EVALUATION')
    else false end
$$;
grant execute on function cmt_360.can_input_form(text) to authenticated;

alter table cmt_360.evaluations enable row level security;
alter table cmt_360.evaluation_scores enable row level security;

create policy "CMT members can view" on cmt_360.evaluations for select to authenticated
  using ((select cmt_360.is_member()));
create policy "Evaluators can insert" on cmt_360.evaluations for insert to authenticated
  with check (cmt_360.can_input_form(form_code) and status <> 'APPROVED');
create policy "Evaluators edit open, approvers approve" on cmt_360.evaluations for update to authenticated
  using ((cmt_360.can_input_form(form_code) and status <> 'APPROVED') or (select cmt_360.can('APPROVE_EVALUATION')))
  with check (cmt_360.can_input_form(form_code) or (select cmt_360.can('APPROVE_EVALUATION')));
create policy "Evaluators delete open" on cmt_360.evaluations for delete to authenticated
  using ((cmt_360.can_input_form(form_code) and status <> 'APPROVED') or (select cmt_360.can('MANAGE_MASTER')));

create policy "CMT members can view" on cmt_360.evaluation_scores for select to authenticated
  using ((select cmt_360.is_member()));
create policy "Evaluators write scores of open evaluations" on cmt_360.evaluation_scores for all to authenticated
  using (exists (select 1 from cmt_360.evaluations e where e.id = evaluation_id and e.status <> 'APPROVED' and cmt_360.can_input_form(e.form_code)))
  with check (exists (select 1 from cmt_360.evaluations e where e.id = evaluation_id and e.status <> 'APPROVED' and cmt_360.can_input_form(e.form_code)));

grant select on cmt_360.v_contracts, cmt_360.v_commissionings, cmt_360.v_unit_monthly, cmt_360.v_qhse_monthly to authenticated;
