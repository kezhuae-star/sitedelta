-- Таблица сотрудников (мастера, прорабы, инженеры и т.д.)
-- Отдельна от таблицы users (системных пользователей)

CREATE TABLE IF NOT EXISTS employees (
    id         SERIAL PRIMARY KEY,
    full_name  TEXT        NOT NULL,
    position   TEXT,
    phone      TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Уникальный индекс чтобы не дублировать одно ФИО
CREATE UNIQUE INDEX IF NOT EXISTS employees_full_name_idx
    ON employees (LOWER(TRIM(full_name)));
