-- ============================================================================
-- TI QUEST — níveis da Masmorra (força dos monstros e recompensa), ajustados pelo Mestre.
-- Vazia (null) = tabela inicial do jogo (src/domain/dungeon.ts, DEFAULT_DUNGEON).
-- ============================================================================
set search_path = tiquest;

alter table settings
  add column dungeon_table jsonb,                        -- um item por nível: { hp, damage, move, attackSpeed, count, minLevel, reward }
  add column dungeon_by text,                            -- nome de quem gravou por último
  add column dungeon_at timestamptz;
