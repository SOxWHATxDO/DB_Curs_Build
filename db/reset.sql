-- ============================================================================
--  NEON VAULT — полная очистка схемы
--
--  Удаляет все объекты проекта в обратном порядке зависимостей.
--  Используйте только в development: данные будут потеряны.
--
--    psql -d neon_vault -f db/reset.sql
--    psql -d neon_vault -f db/schema.sql
--    psql -d neon_vault -f db/seed.sql
--
--  Удаляется только схема проекта (по умолчанию neon_vault), public и соседние
--  схемы не затрагиваются.
-- ============================================================================

\if :{?schema}
\else
  \set schema neon_vault
\endif

BEGIN;

DROP SCHEMA IF EXISTS :"schema" CASCADE;

COMMIT;
