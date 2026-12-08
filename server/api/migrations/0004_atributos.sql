-- ============================================================================
-- TI QUEST — atributos do zero e ponto de atributo na caça/raid (T105).
-- ============================================================================
set search_path = tiquest;

alter table progress
  add column attr_total int not null default 0,        -- pontos de atributo aceitos pela caça e pela raid, desde sempre
  add column attr_date date,
  add column attr_points int not null default 0,       -- quantos hoje (limite diário)
  add column attr_bucket numeric,
  add column attr_bucket_at timestamptz;
