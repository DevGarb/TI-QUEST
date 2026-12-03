-- ============================================================================
-- TI QUEST — jogo ligado ao servidor (T91). Missões, checklist e PDI (regras do Danilo) passam a morar no banco;
-- o servidor roda as MESMAS funções de src/domain. O "save" guarda o estado recreativo de cada herói
-- (bolsa, arsenal, equipamentos, atributos, habilidades, batalhas), para valer em qualquer computador.
-- ============================================================================
set search_path = tiquest;

-- Missões (o documento é o objeto Quest do domínio). `assigned` repete os responsáveis para filtrar rápido.
create table quests (
  id text primary key,
  data jsonb not null,
  assigned text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create index quests_assigned on quests using gin (assigned);

create table checklists (
  id text primary key,
  character_id text not null references characters (id),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index checklists_by_character on checklists (character_id);

create table pdi_plans (
  character_id text primary key references characters (id),
  data jsonb not null
);

create table pdi_milestones (
  id text primary key,
  character_id text not null references characters (id),
  data jsonb not null
);
create index pdi_milestones_by_character on pdi_milestones (character_id);

-- Estado recreativo do herói (nunca vira XP nem avaliação).
create table saves (
  character_id text primary key references characters (id),
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- Tempo real: qualquer mudança avisa a API (LISTEN tiquest_changes) com quem precisa recarregar.
-- O Mestre recebe todos os avisos.
create function notify_change() returns trigger language plpgsql as $$
declare r jsonb := to_jsonb(coalesce(new, old)); ids text[];
begin
  if tg_table_name = 'quests' then
    ids := coalesce(new.assigned, '{}') || coalesce(old.assigned, '{}');
  elsif tg_table_name = 'characters' then
    ids := array[r->>'id'];
  else
    ids := array[r->>'character_id'];
  end if;
  perform pg_notify('tiquest_changes', json_build_object('table', tg_table_name, 'ids', ids)::text);
  return coalesce(new, old);
end $$;

create trigger quests_changes after insert or update or delete on quests for each row execute function notify_change();
create trigger checklists_changes after insert or update or delete on checklists for each row execute function notify_change();
create trigger pdi_plans_changes after insert or update or delete on pdi_plans for each row execute function notify_change();
create trigger pdi_milestones_changes after insert or update or delete on pdi_milestones for each row execute function notify_change();
create trigger ledger_changes after insert or update or delete on xp_ledger for each row execute function notify_change();
create trigger months_changes after insert or update or delete on month_grants for each row execute function notify_change();
create trigger attempts_changes after insert or update or delete on exam_attempts for each row execute function notify_change();
create trigger tickets_changes after insert or update or delete on tickets for each row execute function notify_change();
create trigger characters_changes after insert or update on characters for each row execute function notify_change();
