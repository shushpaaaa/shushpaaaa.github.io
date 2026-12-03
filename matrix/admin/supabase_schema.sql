-- ============================================================================
-- MatrixLab Admin & Test Portal — Supabase Postgres Schema & Strict RLS
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Tests table (public metadata + answer-free public questions for active tests)
create table if not exists public.matrix_tests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  title text not null check (char_length(trim(title)) between 1 and 140),
  description text not null default '',
  mode text not null default 'fixed' check (mode in ('fixed', 'topic')),
  settings jsonb not null default '{}'::jsonb,
  questions_public jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_matrix_tests_slug on public.matrix_tests (slug);
create index if not exists idx_matrix_tests_owner on public.matrix_tests (owner_id, created_at desc);

-- 2. Private answer keys table (ONLY readable by authenticated admin owner — NEVER exposed to students)
create table if not exists public.matrix_test_keys (
  test_id uuid primary key references public.matrix_tests(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  questions_full jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 3. Student submissions table (write-only INSERT for students on active tests; SELECT/DELETE for admin owner only)
create table if not exists public.matrix_submissions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.matrix_tests(id) on delete cascade,
  student_name text not null check (char_length(trim(student_name)) between 1 and 100),
  answers jsonb not null default '[]'::jsonb,
  questions_snapshot jsonb,
  grades_snapshot jsonb,
  score integer,
  total integer not null default 0,
  duration_sec integer not null default 0,
  submitted_at timestamptz not null default now()
);

create index if not exists idx_matrix_submissions_test on public.matrix_submissions (test_id, submitted_at desc);

-- ============================================================================
-- Enable Row-Level Security (RLS) on ALL tables
-- ============================================================================
alter table public.matrix_tests enable row level security;
alter table public.matrix_test_keys enable row level security;
alter table public.matrix_submissions enable row level security;

-- ----------------------------------------------------------------------------
-- Policies: matrix_tests
-- ----------------------------------------------------------------------------
drop policy if exists "Public can read active tests" on public.matrix_tests;
create policy "Public can read active tests"
  on public.matrix_tests
  for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Admin owner can manage own tests" on public.matrix_tests;
create policy "Admin owner can manage own tests"
  on public.matrix_tests
  for all
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- ----------------------------------------------------------------------------
-- Policies: matrix_test_keys (STRICT ADMIN-ONLY — zero anon access)
-- ----------------------------------------------------------------------------
drop policy if exists "Admin owner only on test keys" on public.matrix_test_keys;
create policy "Admin owner only on test keys"
  on public.matrix_test_keys
  for all
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- ----------------------------------------------------------------------------
-- Policies: matrix_submissions (Students can ONLY insert on active tests; ONLY admin owner can read/delete)
-- ----------------------------------------------------------------------------
drop policy if exists "Students can submit to active tests" on public.matrix_submissions;
create policy "Students can submit to active tests"
  on public.matrix_submissions
  for insert
  to anon, authenticated
  with check (
    exists (
      select 1
      from public.matrix_tests t
      where t.id = matrix_submissions.test_id
        and t.is_active = true
    )
  );

drop policy if exists "Admin owner can read submissions for own tests" on public.matrix_submissions;
create policy "Admin owner can read submissions for own tests"
  on public.matrix_submissions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.matrix_tests t
      where t.id = matrix_submissions.test_id
        and t.owner_id = auth.uid()
    )
  );

drop policy if exists "Admin owner can delete submissions for own tests" on public.matrix_submissions;
create policy "Admin owner can delete submissions for own tests"
  on public.matrix_submissions
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.matrix_tests t
      where t.id = matrix_submissions.test_id
        and t.owner_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 4. Public single-exam shared results (short #r=<slug> links for /matrix)
--    Immutable snapshots: anyone can create a single result or view by slug;
--    no UPDATE or DELETE allowed for anon.
-- ----------------------------------------------------------------------------
create table if not exists public.matrix_shared_results (
  slug text primary key check (slug ~ '^[a-z0-9]{6,12}$'),
  payload jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.matrix_shared_results enable row level security;

drop policy if exists "Anyone can read shared exam results" on public.matrix_shared_results;
create policy "Anyone can read shared exam results"
  on public.matrix_shared_results
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can create shared exam results" on public.matrix_shared_results;
create policy "Anyone can create shared exam results"
  on public.matrix_shared_results
  for insert
  to anon, authenticated
  with check (
    slug ~ '^[a-z0-9]{6,12}$'
    and pg_column_size(payload) < 120000
  );
