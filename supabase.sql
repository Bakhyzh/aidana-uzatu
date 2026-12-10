begin;

create table if not exists public.uzatu_responses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  guest_name text not null check (char_length(btrim(guest_name)) between 1 and 100),
  attendance text not null check (attendance in ('yes', 'with_spouse', 'no')),
  companions integer not null check (
    (attendance = 'yes' and companions >= 0)
    or (attendance = 'with_spouse' and companions >= 1)
    or (attendance = 'no' and companions = 0)
  ),
  total_attendees bigint generated always as (
    case when attendance = 'no' then 0 else companions::bigint + 1 end
  ) stored
);

alter table public.uzatu_responses enable row level security;
revoke all on table public.uzatu_responses from public, anon, authenticated;
grant insert (guest_name, attendance, companions) on public.uzatu_responses to anon;

drop policy if exists "Guests can submit responses" on public.uzatu_responses;
create policy "Guests can submit responses"
  on public.uzatu_responses for insert to anon with check (true);

commit;
