-- ============================================================================
-- TI QUEST — fase antiabuso (T99): limites por tempo conferidos no servidor e lista de suspeitas para o Mestre.
-- ============================================================================
set search_path = tiquest;

-- Caça: balde de pontos (enche por minuto), total ganho e base dos pontos de habilidade já existentes.
alter table progress
  add column hunt_total int not null default 0,
  add column hunt_bucket numeric,
  add column hunt_bucket_at timestamptz,
  add column skill_baseline int;                -- null = herói de antes desta versão (vale o que já tinha, uma vez)
alter table progress alter column skill_baseline set default 0;   -- herói novo começa do zero

-- Save: créditos de ganho (valor e materiais) e quando foram conferidos.
alter table saves
  add column value_credit numeric,
  add column material_credit numeric,
  add column checked_at timestamptz;

-- Sinais para o Mestre revisar (nunca banem sozinhos).
create table abuse_flags (
  id bigserial primary key,
  character_id text not null references characters (id),
  kind text not null,
  detail jsonb not null default '{}',
  at timestamptz not null default now()
);
create index abuse_flags_recent on abuse_flags (character_id, kind, at desc);
