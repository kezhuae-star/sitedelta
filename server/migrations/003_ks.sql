-- Цена за единицу работ (нужна для КС-2)
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS unit_price DECIMAL(15,2);

-- ─── КС-2: Акты о приёмке выполненных работ ─────────────────────────────
CREATE TABLE IF NOT EXISTS ks2_acts (
    id               SERIAL PRIMARY KEY,
    number           TEXT          NOT NULL,
    date             DATE          NOT NULL DEFAULT CURRENT_DATE,
    project_id       INTEGER       REFERENCES projects(id) ON DELETE SET NULL,
    contractor       TEXT,
    customer         TEXT,
    contract_number  TEXT,
    contract_date    DATE,
    period_start     DATE,
    period_end       DATE,
    total_amount     DECIMAL(15,2) DEFAULT 0,
    status           TEXT          DEFAULT 'Черновик',
    notes            TEXT,
    created_at       TIMESTAMPTZ   DEFAULT NOW()
);

-- Позиции КС-2 (таблица работ)
CREATE TABLE IF NOT EXISTS ks2_items (
    id           SERIAL PRIMARY KEY,
    ks2_id       INTEGER       NOT NULL REFERENCES ks2_acts(id) ON DELETE CASCADE,
    row_number   INTEGER       NOT NULL DEFAULT 1,
    work_name    TEXT          NOT NULL,
    unit         TEXT          DEFAULT 'м³',
    unit_price   DECIMAL(15,2) DEFAULT 0,
    volume_plan  DECIMAL(15,3),
    volume_fact  DECIMAL(15,3) DEFAULT 0,
    task_id      INTEGER       REFERENCES tasks(id) ON DELETE SET NULL
);

-- ─── КС-3: Справки о стоимости выполненных работ ─────────────────────────
CREATE TABLE IF NOT EXISTS ks3_acts (
    id              SERIAL PRIMARY KEY,
    number          TEXT          NOT NULL,
    date            DATE          NOT NULL DEFAULT CURRENT_DATE,
    project_id      INTEGER       REFERENCES projects(id) ON DELETE SET NULL,
    contractor      TEXT,
    customer        TEXT,
    contract_number TEXT,
    period_start    DATE,
    period_end      DATE,
    total_amount    DECIMAL(15,2) DEFAULT 0,
    status          TEXT          DEFAULT 'Черновик',
    created_at      TIMESTAMPTZ   DEFAULT NOW()
);

-- Связь КС-3 ↔ КС-2 (один КС-3 может включать несколько КС-2)
CREATE TABLE IF NOT EXISTS ks3_ks2 (
    ks3_id INTEGER NOT NULL REFERENCES ks3_acts(id) ON DELETE CASCADE,
    ks2_id INTEGER NOT NULL REFERENCES ks2_acts(id) ON DELETE CASCADE,
    PRIMARY KEY (ks3_id, ks2_id)
);
