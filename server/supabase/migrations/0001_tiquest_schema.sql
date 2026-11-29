-- ============================================================================
-- TI QUEST — schema do servidor (Etapa C). NÃO APLICADO. Revisar antes de rodar.
-- Destino: o mesmo projeto Supabase do GRTI (login único) ou um projeto próprio.
-- Convive com o schema `quest` (outbox do GRTI) — por isso este usa `tiquest`.
--
-- Princípios:
--  * O jogador só lê o que é seu; o Mestre (admin da organização T.I no GRTI) lê tudo.
--  * Regras de jogo sensíveis (XP, pontos do mês, provas, limite diário) só mudam por
--    funções SECURITY DEFINER que validam tudo no servidor. O navegador não grava direto.
--  * Pontos do mês guardam só o número. Não existe coluna para motivo de ausência.
--  * Gabarito das provas fica em tabela separada, invisível para o jogador; a nota é calculada aqui.
--  * Telemetria das provas é apagada 90 dias depois da validação (purge_old_telemetry).
-- ============================================================================

create schema if not exists tiquest;

-- Organização T.I (uma linha). Preencher com o organization_id do GRTI.
create table tiquest.settings (
  id boolean primary key default true check (id),
  organization_id uuid not null,
  -- Início da integração (T47): eventos do GRTI anteriores a esta data são ignorados ("daqui pra frente").
  go_live_at timestamptz not null default now()
);

-- É Mestre? = admin (ou super_admin) da organização T.I no GRTI.
create or replace function tiquest.is_master() returns boolean
language sql stable security definer set search_path = public, tiquest as $$
  select exists (
    select 1 from public.user_organization_roles r, tiquest.settings s
    where r.user_id = auth.uid() and r.organization_id = s.organization_id and r.role in ('admin', 'super_admin')
  )
$$;

-- ───────────────────────── personagens e XP ─────────────────────────
create table tiquest.characters (
  id text primary key,
  user_id uuid unique references auth.users (id),
  display_name text not null,
  job_title text not null default '',
  class_id text not null,
  weapon text,
  appearance jsonb,
  title text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function tiquest.my_character() returns text
language sql stable security definer set search_path = tiquest as $$
  select id from tiquest.characters where user_id = auth.uid()
$$;

create table tiquest.xp_ledger (
  id text primary key,
  character_id text not null references tiquest.characters (id),
  source_type text not null check (source_type in ('QUEST', 'CHECKLIST', 'SEASON', 'ADJUSTMENT')),
  source_id text not null,
  amount int not null check (amount <> 0),
  reason text not null check (length(trim(reason)) > 0),
  approved_by text,
  granted_at timestamptz not null default now(),
  unique (character_id, source_type, source_id),
  check (source_type not in ('QUEST', 'ADJUSTMENT') or approved_by is not null)
);

-- ───────────────────────── mês, progresso, bolsa, arsenal ─────────────────────────
create table tiquest.month_grants (
  id text primary key,
  character_id text not null references tiquest.characters (id),
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  points int not null check (points between 0 and 21),
  granted_by uuid not null,
  granted_at timestamptz not null default now(),
  claimed_at timestamptz,
  unique (character_id, month)
);

create table tiquest.progress (
  character_id text primary key references tiquest.characters (id),
  allocated jsonb not null default '{}',
  respecs int not null default 0,
  skill_levels jsonb not null default '{}',
  skill_points int not null default 0 check (skill_points >= 0),
  skill_respecs int not null default 0,
  skill_progress numeric not null default 0,
  hunt_date date,
  hunt_points int not null default 0
);

create table tiquest.wallets (
  character_id text primary key references tiquest.characters (id),
  gold int not null default 50 check (gold >= 0),
  items jsonb not null default '{"pocao_vida":3,"pocao_mana":3,"elixir":0}'
);

create table tiquest.armory (
  character_id text primary key references tiquest.characters (id),
  rarity jsonb not null default '{}',
  claimed text[] not null default '{}'
);

create table tiquest.battles (
  id uuid primary key default gen_random_uuid(),
  character_id text not null references tiquest.characters (id),
  quest_id text,
  result text not null check (result in ('WON', 'LOST', 'FLED')),
  seconds int not null default 0,
  practice boolean not null default false,
  at timestamptz not null default now()
);

-- ───────────────────────── provas ─────────────────────────
create table tiquest.exams (
  id text primary key,
  track text not null,
  tier int not null check (tier between 1 and 5),
  title text not null,
  study text not null default '',
  questions jsonb not null,           -- SEM respostas (só enunciado, alternativas e tipo)
  block_paste boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table tiquest.exam_keys (
  exam_id text primary key references tiquest.exams (id) on delete cascade,
  answers jsonb not null              -- gabarito: índice da alternativa ou lista de respostas aceitas
);

create table tiquest.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  character_id text not null references tiquest.characters (id),
  exam_id text not null references tiquest.exams (id),
  answers jsonb not null,
  auto_score numeric not null,
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED', 'RETRY')),
  telemetry jsonb,                    -- colagens, cópias, saídas da aba (apagado 90 dias após a validação)
  created_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  note text
);
create unique index exam_one_pending on tiquest.exam_attempts (character_id, exam_id) where status = 'PENDING';

-- Eventos do GRTI já processados (idempotência).
create table tiquest.events_inbox (
  event_id text primary key,
  event_type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

-- Chamados do GRTI como monstros (T45). Fechado + pontuado = monstro "pronto"; o XP só entra no ledger
-- quando o técnico derrota o monstro (claim_ticket_xp), uma vez. Só dados mínimos (sem solicitante/descrição).
create table tiquest.tickets (
  ticket_id text primary key,
  character_id text not null references tiquest.characters (id),
  title_short text,
  category text,
  status text not null check (status in ('OPEN', 'CLOSED')),
  points int check (points >= 0),
  closed_at timestamptz,
  updated_at timestamptz not null default now()
);

-- ───────────────────────── RLS ─────────────────────────
alter table tiquest.characters enable row level security;
alter table tiquest.xp_ledger enable row level security;
alter table tiquest.month_grants enable row level security;
alter table tiquest.progress enable row level security;
alter table tiquest.wallets enable row level security;
alter table tiquest.armory enable row level security;
alter table tiquest.battles enable row level security;
alter table tiquest.exams enable row level security;
alter table tiquest.exam_keys enable row level security;
alter table tiquest.exam_attempts enable row level security;
alter table tiquest.events_inbox enable row level security;
alter table tiquest.tickets enable row level security;

-- Personagens: todos da organização veem nome/classe (aparecem na vila); cada um edita só a aparência.
create policy chars_read on tiquest.characters for select to authenticated using (true);
create policy chars_own_update on tiquest.characters for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on tiquest.characters from authenticated;
grant update (display_name, appearance, title, weapon) on tiquest.characters to authenticated;

-- Dados individuais: só a própria pessoa e o Mestre (D20).
create policy tickets_read on tiquest.tickets for select to authenticated using (character_id = tiquest.my_character() or tiquest.is_master());
create policy ledger_read on tiquest.xp_ledger for select to authenticated using (character_id = tiquest.my_character() or tiquest.is_master());
create policy months_read on tiquest.month_grants for select to authenticated using (character_id = tiquest.my_character() or tiquest.is_master());
create policy progress_read on tiquest.progress for select to authenticated using (character_id = tiquest.my_character() or tiquest.is_master());
create policy wallets_read on tiquest.wallets for select to authenticated using (character_id = tiquest.my_character() or tiquest.is_master());
create policy armory_read on tiquest.armory for select to authenticated using (character_id = tiquest.my_character() or tiquest.is_master());
create policy battles_read on tiquest.battles for select to authenticated using (character_id = tiquest.my_character() or tiquest.is_master());
create policy attempts_read on tiquest.exam_attempts for select to authenticated using (character_id = tiquest.my_character() or tiquest.is_master());
create policy exams_read on tiquest.exams for select to authenticated using (true);
create policy keys_master on tiquest.exam_keys for select to authenticated using (tiquest.is_master());
-- events_inbox: sem política para authenticated → só service_role.

-- ───────────────────────── funções de jogo (validam no servidor) ─────────────────────────

-- Mestre fecha o mês informando só as faltas injustificadas. Mês já resgatado não muda.
create or replace function tiquest.close_month(_month text, _entries jsonb) returns int
language plpgsql security definer set search_path = tiquest as $$
declare e jsonb; n int := 0;
begin
  if not tiquest.is_master() then raise exception 'apenas o Mestre'; end if;
  for e in select * from jsonb_array_elements(_entries) loop
    insert into month_grants (id, character_id, month, points, granted_by)
    values ('mg_'||_month||'_'||(e->>'character_id'), e->>'character_id', _month,
            greatest(0, 21 - greatest(0, (e->>'absences')::int)), auth.uid())
    on conflict (character_id, month) do update
      set points = excluded.points, granted_by = excluded.granted_by, granted_at = now()
      where month_grants.claimed_at is null;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Check-in do mês: marca o resgate e entrega o pacote de consumíveis.
create or replace function tiquest.claim_month(_grant_id text) returns boolean
language plpgsql security definer set search_path = tiquest as $$
declare me text := tiquest.my_character();
begin
  update month_grants set claimed_at = now() where id = _grant_id and character_id = me and claimed_at is null;
  if not found then return false; end if;
  insert into wallets (character_id) values (me) on conflict do nothing;
  update wallets set items = jsonb_build_object(
      'pocao_vida', coalesce((items->>'pocao_vida')::int, 0) + 3,
      'pocao_mana', coalesce((items->>'pocao_mana')::int, 0) + 3,
      'elixir', coalesce((items->>'elixir')::int, 0) + 1)
  where character_id = me;
  return true;
end $$;

-- Pontos de habilidade da caça: o limite diário (30) é aplicado AQUI, não no navegador.
create or replace function tiquest.add_hunt_points(_points int, _progress numeric) returns int
language plpgsql security definer set search_path = tiquest as $$
declare me text := tiquest.my_character(); today date := (now() at time zone 'America/Sao_Paulo')::date; used int; ok int;
begin
  insert into progress (character_id) values (me) on conflict do nothing;
  select case when hunt_date = today then hunt_points else 0 end into used from progress where character_id = me;
  ok := least(greatest(_points, 0), 30 - used);
  update progress set skill_points = skill_points + ok, skill_progress = least(greatest(_progress, 0), 0.99),
                      hunt_date = today, hunt_points = used + ok
  where character_id = me;
  return ok;
end $$;

-- Envio de prova: nota calculada no servidor com o gabarito; exige ≥ 70% nas objetivas.
create or replace function tiquest.submit_exam(_exam_id text, _answers jsonb, _telemetry jsonb) returns uuid
language plpgsql security definer set search_path = tiquest as $$
declare me text := tiquest.my_character(); k jsonb; total int := 0; right_ int := 0; i int; score numeric; new_id uuid;
begin
  select answers into k from exam_keys where exam_id = _exam_id;
  if k is null then raise exception 'prova inexistente'; end if;
  for i in 0 .. jsonb_array_length(k) - 1 loop
    if k->i is null or jsonb_typeof(k->i) = 'null' then continue; end if;   -- prática: o Mestre corrige
    total := total + 1;
    if jsonb_typeof(k->i) = 'number' and (_answers->i) = (k->i) then right_ := right_ + 1;
    elsif jsonb_typeof(k->i) = 'array' and exists (
      select 1 from jsonb_array_elements_text(k->i) a
      where lower(trim(a)) = lower(trim(coalesce(_answers->>i, '')))) then right_ := right_ + 1;
    end if;
  end loop;
  score := case when total = 0 then 1 else right_::numeric / total end;
  if score < 0.7 then return null; end if;
  insert into exam_attempts (character_id, exam_id, answers, auto_score, telemetry)
  values (me, _exam_id, _answers, score, _telemetry) returning id into new_id;
  return new_id;
end $$;

create or replace function tiquest.review_exam(_attempt uuid, _status text, _note text) returns boolean
language plpgsql security definer set search_path = tiquest as $$
begin
  if not tiquest.is_master() then raise exception 'apenas o Mestre'; end if;
  update exam_attempts set status = _status, note = nullif(trim(_note), ''), reviewed_by = auth.uid(), reviewed_at = now()
  where id = _attempt and status = 'PENDING' and _status in ('APPROVED', 'REJECTED', 'RETRY');
  return found;
end $$;

-- Retenção da telemetria das provas (agendar diariamente com pg_cron).
create or replace function tiquest.purge_old_telemetry() returns int
language sql security definer set search_path = tiquest as $$
  with u as (update exam_attempts set telemetry = null
             where telemetry is not null and reviewed_at < now() - interval '90 days' returning 1)
  select count(*)::int from u
$$;

-- Evento do GRTI (chamado pela edge function com service_role). Idempotente por event_id.
-- A tradução segue src/domain/grtiEvents.ts: atribuído/reaberto = monstro adormecido; fechado = monstro pronto
-- com a pontuação do chamado. Nenhum XP entra aqui (T45): ele é coletado em claim_ticket_xp.
create or replace function tiquest.ingest_grti_event(_event jsonb) returns boolean
language plpgsql security definer set search_path = tiquest as $$
declare
  ch text; tid text := _event->'payload'->>'ticket_id'; et text := _event->>'event_type';
  pts int := nullif((_event->'payload'->>'points')::int, 0);
  at timestamptz := coalesce((_event->>'occurred_at')::timestamptz, now());
begin
  insert into events_inbox (event_id, event_type, payload) values (_event->>'event_id', et, _event)
  on conflict (event_id) do nothing;
  if not found then return false; end if;
  -- Daqui pra frente: nada anterior ao início da integração vira monstro.
  if at < (select go_live_at from settings) then return true; end if;
  select id into ch from characters where user_id = (_event->>'user_id')::uuid;
  if ch is null or tid is null then return true; end if;
  if et in ('ticket.assigned', 'ticket.reopened') then
    insert into tickets (ticket_id, character_id, title_short, category, status, points)
    values (tid, ch, left(_event->'payload'->>'title_short', 80), _event->'payload'->>'category_name', 'OPEN', pts)
    on conflict (ticket_id) do update set character_id = excluded.character_id, status = 'OPEN', closed_at = null, updated_at = now(),
      points = coalesce(excluded.points, tickets.points);
  elsif et in ('ticket.closed', 'ticket.scored') then
    -- Fechado e pontuado = monstro acordado (status CLOSED). Fechado sem pontos ainda = espera (OPEN).
    insert into tickets (ticket_id, character_id, title_short, category, status, points, closed_at)
    values (tid, ch, left(_event->'payload'->>'title_short', 80), _event->'payload'->>'category_name',
            case when pts is not null then 'CLOSED' else 'OPEN' end, pts, at)
    on conflict (ticket_id) do update set
      points = coalesce(excluded.points, tickets.points),
      status = case when coalesce(excluded.points, tickets.points) is not null then 'CLOSED' else tickets.status end,
      closed_at = excluded.closed_at, updated_at = now();
  end if;
  return true;
end $$;

-- Realtime (T47): o jogo do técnico escuta INSERT/UPDATE em tiquest.tickets (a RLS entrega só os dele)
-- e o monstro aparece na hora, sem recarregar.
alter publication supabase_realtime add table tiquest.tickets;

-- O técnico derrotou o monstro do próprio chamado fechado: XP = 10 por ponto (mínimo 10), uma única vez.
-- Limite conhecido: a vitória acontece no navegador. O teto é o próprio chamado (fechado e pontuado no GRTI),
-- então burlar o combate só antecipa um XP que já era devido.
create or replace function tiquest.claim_ticket_xp(_ticket text) returns int
language plpgsql security definer set search_path = tiquest as $$
declare ch text := tiquest.my_character(); t tickets; xp int;
begin
  select * into t from tickets where ticket_id = _ticket and character_id = ch and status = 'CLOSED';
  if not found then return 0; end if;
  xp := greatest(10, coalesce(t.points, 0) * 10);
  insert into xp_ledger (id, character_id, source_type, source_id, amount, reason, approved_by)
  values ('xp_'||ch||'::QUEST::grti:'||_ticket, ch, 'QUEST', 'grti:'||_ticket, xp,
          'Monstro do chamado derrotado ('||coalesce(t.points, 0)||' pts)', 'grti')
  on conflict (character_id, source_type, source_id) do nothing;
  if not found then return 0; end if;
  return xp;
end $$;

revoke all on function tiquest.ingest_grti_event(jsonb) from public, anon, authenticated;
revoke all on function tiquest.purge_old_telemetry() from public, anon, authenticated;
grant usage on schema tiquest to authenticated;
grant select on all tables in schema tiquest to authenticated;
grant execute on function tiquest.close_month(text, jsonb), tiquest.claim_month(text), tiquest.add_hunt_points(int, numeric),
  tiquest.submit_exam(text, jsonb, jsonb), tiquest.review_exam(uuid, text, text), tiquest.claim_ticket_xp(text), tiquest.my_character(), tiquest.is_master() to authenticated;
