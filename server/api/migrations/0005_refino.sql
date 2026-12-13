-- ============================================================================
-- TI QUEST — tabela do refino do Ferreiro, ajustada pelo Mestre.
-- Vazia (null) = tabela inicial do jogo (src/domain/refine.ts, DEFAULT_REFINE).
-- ============================================================================
set search_path = tiquest;

alter table settings
  add column refine_table jsonb,                         -- 5 níveis: { gold, materials, gear, weapon }
  add column refine_by text,                             -- nome de quem gravou por último
  add column refine_at timestamptz;
