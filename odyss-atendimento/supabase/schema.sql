-- =====================================================================
-- ODYSS · Atendimento Ágil — esquema do Supabase
-- Rode este arquivo inteiro no SQL Editor do seu projeto (uma vez).
-- Cliente (anônimo) só usa as funções client_* com o token da mesa.
-- Equipe (usuário autenticado do estabelecimento) lê e escreve com RLS.
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- tabelas ----------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  bar_name text not null default 'Hangar 08',
  menu_url text not null default '',
  public_url text not null default '',
  odyss_msg text not null default 'Seu negócio também pode ter um sistema assim.',
  odyss_url text not null default '',
  auto_close_min int not null default 5,
  expire_open_min int not null default 30,
  warn_min int not null default 2,
  late_min int not null default 5,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict do nothing;

create table if not exists public.venue_tables (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  token text not null unique default encode(gen_random_bytes(8), 'hex'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.waiters (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  pin_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.venue_tables(id) on delete cascade,
  categories text[] not null default '{}',
  status text not null default 'open' check (status in ('open','accepted','done','expired','cancelled')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by uuid references public.waiters(id) on delete set null,
  done_at timestamptz,
  closed_by text,
  release_count int not null default 0
);
-- um chamado ativo por mesa (também protege contra cliques duplos simultâneos)
create unique index if not exists calls_one_active_per_table on public.calls(table_id) where status in ('open','accepted');
create index if not exists calls_created_at on public.calls(created_at);

create table if not exists public.promos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  image_url text,
  kind text not null default 'price' check (kind in ('price','event')),
  old_price numeric(10,2),
  new_price numeric(10,2),
  starts_at timestamptz,
  ends_at timestamptz,
  recurrence jsonb,          -- {"days":[5,6],"start":"18:00","end":"02:00"}
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- RLS ----------
alter table public.settings enable row level security;
alter table public.venue_tables enable row level security;
alter table public.waiters enable row level security;
alter table public.calls enable row level security;
alter table public.promos enable row level security;

drop policy if exists staff_all on public.settings;      create policy staff_all on public.settings      for all to authenticated using (true) with check (true);
drop policy if exists staff_all on public.venue_tables;  create policy staff_all on public.venue_tables  for all to authenticated using (true) with check (true);
drop policy if exists staff_all on public.calls;         create policy staff_all on public.calls         for all to authenticated using (true) with check (true);
drop policy if exists staff_all on public.promos;        create policy staff_all on public.promos        for all to authenticated using (true) with check (true);
drop policy if exists staff_all on public.waiters;       create policy staff_all on public.waiters       for all to authenticated using (true) with check (true);
-- o hash do PIN nunca sai do banco
revoke all on public.waiters from anon, authenticated;
grant select (id, name, active, created_at), delete on public.waiters to authenticated;
grant update (name, active) on public.waiters to authenticated;
revoke all on public.settings, public.venue_tables, public.calls, public.promos from anon;
grant select, insert, update, delete on public.settings, public.venue_tables, public.calls, public.promos to authenticated;

-- ---------- limpeza: fechamento automático e chamados esquecidos ----------
create or replace function public.sweep_calls() returns int
language plpgsql security definer set search_path = public as $$
declare s settings; n int := 0; k int;
begin
  select * into s from settings where id = 1;
  update calls set status = 'done', done_at = accepted_at + make_interval(mins => s.auto_close_min), closed_by = 'auto'
   where status = 'accepted' and accepted_at < now() - make_interval(mins => s.auto_close_min);
  get diagnostics k = row_count; n := n + k;
  update calls set status = 'expired', done_at = now(), closed_by = 'auto'
   where status = 'open' and created_at < now() - make_interval(mins => s.expire_open_min);
  get diagnostics k = row_count; n := n + k;
  return n;
end $$;

-- chamado ativo de uma mesa, já com nome da mesa e do garçom
create or replace function public._active_call(p_table uuid) returns json
language sql stable security definer set search_path = public as $$
  select to_json(x) from (
    select c.*, t.label as table_label, coalesce(w.name, '') as waiter_name
      from calls c join venue_tables t on t.id = c.table_id left join waiters w on w.id = c.accepted_by
     where c.table_id = p_table and c.status in ('open','accepted') limit 1) x
$$;

-- ---------- funções do CLIENTE (anônimo, exigem o token da mesa) ----------
create or replace function public.client_open(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare t venue_tables; s settings;
begin
  perform sweep_calls();
  select * into t from venue_tables where token = p_token;
  if not found then return json_build_object('ok', false, 'reason', 'invalid'); end if;
  if not t.active then return json_build_object('ok', false, 'reason', 'inactive', 'table', json_build_object('label', t.label)); end if;
  select * into s from settings where id = 1;
  return json_build_object('ok', true, 'now', now(),
    'table', json_build_object('id', t.id, 'label', t.label),
    'settings', json_build_object('bar_name', s.bar_name, 'menu_url', s.menu_url, 'odyss_msg', s.odyss_msg, 'odyss_url', s.odyss_url, 'auto_close_min', s.auto_close_min),
    'call', _active_call(t.id),
    'promos', coalesce((select json_agg(p order by p.sort) from promos p where p.active and (p.ends_at is null or p.ends_at > now())), '[]'::json));
end $$;

create or replace function public.client_poll(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare t venue_tables;
begin
  select * into t from venue_tables where token = p_token;
  if not found then return json_build_object('ok', false, 'reason', 'invalid'); end if;
  if not t.active then return json_build_object('ok', false, 'reason', 'inactive'); end if;
  return json_build_object('ok', true, 'now', now(), 'call', _active_call(t.id));
end $$;

create or replace function public.client_call(p_token text, p_categories text[]) returns json
language plpgsql security definer set search_path = public as $$
declare t venue_tables; cats text[]; merged boolean := false; tries int := 0;
begin
  select * into t from venue_tables where token = p_token and active;
  if not found then return json_build_object('ok', false, 'reason', 'invalid'); end if;
  cats := array(select distinct x from unnest(coalesce(p_categories, '{}')) x where x in ('alcool','sem','comida','ajuda'));
  perform sweep_calls();
  loop
    update calls set categories = array(select distinct x from unnest(categories || cats) x)
     where table_id = t.id and status in ('open','accepted');
    if found then merged := true; exit; end if;
    begin
      insert into calls (table_id, categories) values (t.id, cats);
      exit;
    exception when unique_violation then
      tries := tries + 1; if tries > 2 then raise; end if;  -- outro toque chegou junto: mescla no próximo giro
    end;
  end loop;
  return json_build_object('ok', true, 'merged', merged, 'now', now(), 'call', _active_call(t.id));
end $$;

create or replace function public.client_done(p_token text, p_call uuid) returns json
language plpgsql security definer set search_path = public as $$
begin
  update calls c set status = 'done', done_at = now(), closed_by = 'client'
    from venue_tables t
   where c.id = p_call and t.id = c.table_id and t.token = p_token and c.status in ('open','accepted');
  return json_build_object('ok', true);
end $$;

-- ---------- funções da EQUIPE (autenticado) ----------
create or replace function public.staff_accept(p_call uuid, p_waiter uuid) returns json
language plpgsql security definer set search_path = public as $$
declare st text; who text;
begin
  -- atômico: só um garçom consegue trocar 'open' por 'accepted'
  update calls set status = 'accepted', accepted_at = now(), accepted_by = p_waiter
   where id = p_call and status = 'open';
  if found then return json_build_object('ok', true); end if;
  select c2.status, coalesce(w.name, '') into st, who from calls c2 left join waiters w on w.id = c2.accepted_by where c2.id = p_call;
  return json_build_object('ok', false, 'reason', case when st = 'accepted' then 'taken' when st is null then 'gone' else 'closed' end, 'by', who);
end $$;

create or replace function public.staff_release(p_call uuid, p_waiter uuid) returns json
language plpgsql security definer set search_path = public as $$
begin
  update calls set status = 'open', accepted_at = null, accepted_by = null, release_count = release_count + 1
   where id = p_call and status = 'accepted' and accepted_by = p_waiter;
  return json_build_object('ok', found);
end $$;

create or replace function public.staff_complete(p_call uuid, p_waiter uuid) returns json
language plpgsql security definer set search_path = public as $$
begin
  update calls set status = 'done', done_at = now(), closed_by = 'waiter',
         accepted_by = coalesce(accepted_by, p_waiter), accepted_at = coalesce(accepted_at, now())
   where id = p_call and status in ('open','accepted');
  return json_build_object('ok', found);
end $$;

create or replace function public.staff_verify_pin(p_waiter uuid, p_pin text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from waiters where id = p_waiter and active and pin_hash = crypt(p_pin, pin_hash))
$$;

create or replace function public.staff_save_waiter(p_id uuid, p_name text, p_pin text, p_active boolean default true) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v uuid;
begin
  if p_pin is not null and p_pin !~ '^\d{4}$' then raise exception 'PIN deve ter 4 dígitos'; end if;
  if p_id is null then
    insert into waiters (name, pin_hash, active) values (p_name, crypt(p_pin, gen_salt('bf')), coalesce(p_active, true)) returning id into v;
  else
    update waiters set name = p_name, active = coalesce(p_active, active),
           pin_hash = case when p_pin is null or p_pin = '' then pin_hash else crypt(p_pin, gen_salt('bf')) end
     where id = p_id returning id into v;
  end if;
  return v;
end $$;

-- permissões das funções
revoke all on function public.sweep_calls(), public._active_call(uuid) from public;
grant execute on function public.client_open(text), public.client_poll(text), public.client_call(text, text[]), public.client_done(text, uuid) to anon, authenticated;
revoke execute on function public.staff_accept(uuid, uuid), public.staff_release(uuid, uuid), public.staff_complete(uuid, uuid), public.staff_verify_pin(uuid, text), public.staff_save_waiter(uuid, text, text, boolean) from public, anon;
grant execute on function public.staff_accept(uuid, uuid), public.staff_release(uuid, uuid), public.staff_complete(uuid, uuid), public.staff_verify_pin(uuid, text), public.staff_save_waiter(uuid, text, text, boolean), public.sweep_calls() to authenticated;

-- ---------- tempo real para a equipe ----------
do $$ begin
  alter publication supabase_realtime add table public.calls;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.promos;
exception when duplicate_object then null; end $$;

-- ---------- fotos das promoções ----------
insert into storage.buckets (id, name, public) values ('promos', 'promos', true) on conflict (id) do nothing;
drop policy if exists "promos_upload" on storage.objects;
create policy "promos_upload" on storage.objects for insert to authenticated with check (bucket_id = 'promos');
drop policy if exists "promos_delete" on storage.objects;
create policy "promos_delete" on storage.objects for delete to authenticated using (bucket_id = 'promos');

-- ---------- fechamento automático a cada minuto (ative a extensão pg_cron em Database › Extensions) ----------
-- select cron.schedule('odyss-sweep', '* * * * *', $$select public.sweep_calls()$$);

-- ---------- dados iniciais opcionais ----------
-- insert into public.venue_tables (label) select 'Mesa ' || lpad(g::text, 2, '0') from generate_series(1, 20) g;
-- select public.staff_save_waiter(null, 'Lucas', '1111', true);
