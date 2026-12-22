-- ============================================================================
-- TI QUEST — teto diário de valor no save (T150): além do crédito por minuto, um limite de ganho por dia, para um
-- jogo que insiste em salvar valor a mais não ir passando aos poucos ao longo dos dias.
-- ============================================================================
set search_path = tiquest;

alter table saves
  add column value_day date,
  add column value_day_gain numeric not null default 0;
