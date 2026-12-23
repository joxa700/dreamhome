-- =====================================================================
--  DREAMHOME — migration 014: furniture reviews
--  Run in Supabase Dashboard → SQL Editor → New query → Run.
--  Safe to re-run (idempotent). Requires 006 (furniture_products).
--
--  * Any logged-in user: 1–5 stars and an optional comment, one review
--    per product; may edit and delete their own. An admin deletes any,
--    but edits nobody else's words.
--  * The author's name is written by the database from the profile
--    ("Aziz K."), so nobody can sign as somebody else, and the full
--    name, email and phone never leave the profile.
--  * furniture_ratings: average and count per product, for the cards.
-- =====================================================================

create table if not exists public.furniture_reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.furniture_products (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint furniture_reviews_one_per_user unique (product_id, user_id)
);

create index if not exists furniture_reviews_product_idx on public.furniture_reviews (product_id, created_at desc);
create index if not exists furniture_reviews_user_idx on public.furniture_reviews (user_id);

-- ---------------------------------------------------------------------
-- 1. WHAT THE DATABASE WRITES ITSELF
-- ---------------------------------------------------------------------
create or replace function public.prepare_furniture_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if tg_op = 'UPDATE' then
    new.id         := old.id;
    new.product_id := old.product_id;
    new.user_id    := old.user_id;
    new.created_at := old.created_at;
  else
    new.created_at := now();
  end if;
  new.updated_at := now();
  new.comment    := nullif(btrim(new.comment), '');

  -- "Aziz Karimov" → "Aziz K."; no name → null (the page says "User").
  select nullif(regexp_replace(btrim(p.full_name), '\s+', ' ', 'g'), '') into v_name
  from public.profiles p where p.id = new.user_id;
  -- Some accounts have an email address for a name: never show it.
  if v_name like '%@%' then
    v_name := null;
  end if;
  new.author_name := left(split_part(v_name, ' ', 1), 40)
    || case when split_part(v_name, ' ', 2) <> '' then ' ' || upper(left(split_part(v_name, ' ', 2), 1)) || '.' else '' end;
  return new;
end;
$$;

revoke all on function public.prepare_furniture_review() from public, anon, authenticated;

drop trigger if exists prepare_furniture_review on public.furniture_reviews;
create trigger prepare_furniture_review
  before insert or update on public.furniture_reviews
  for each row execute function public.prepare_furniture_review();

-- ---------------------------------------------------------------------
-- 2. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.furniture_reviews enable row level security;

revoke all on public.furniture_reviews from anon, authenticated;
grant select, delete                                 on public.furniture_reviews to authenticated;
grant insert (product_id, user_id, rating, comment)  on public.furniture_reviews to authenticated;
grant update (rating, comment)                       on public.furniture_reviews to authenticated;

drop policy if exists "furniture_reviews: read" on public.furniture_reviews;
create policy "furniture_reviews: read" on public.furniture_reviews
  for select to authenticated using (true);

drop policy if exists "furniture_reviews: write own" on public.furniture_reviews;
create policy "furniture_reviews: write own" on public.furniture_reviews
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.furniture_products p where p.id = product_id and p.is_active)
  );

drop policy if exists "furniture_reviews: edit own" on public.furniture_reviews;
create policy "furniture_reviews: edit own" on public.furniture_reviews
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "furniture_reviews: delete own or admin" on public.furniture_reviews;
create policy "furniture_reviews: delete own or admin" on public.furniture_reviews
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 3. AVERAGES (runs with the reader's own rights: RLS above applies)
-- ---------------------------------------------------------------------
create or replace view public.furniture_ratings
with (security_invoker = true) as
  select product_id, round(avg(rating), 1) as average, count(*)::int as reviews
  from public.furniture_reviews
  group by product_id;

revoke all on public.furniture_ratings from anon, authenticated;
grant select on public.furniture_ratings to authenticated;

notify pgrst, 'reload schema';

-- Quick check:
--   select * from public.furniture_ratings;
-- =====================================================================
