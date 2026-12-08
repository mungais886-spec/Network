BEGIN;

INSERT INTO permissions (permission_key)
SELECT key FROM (VALUES
  ('finance.manage'),
  ('requisitions.view'),
  ('requisitions.create')
) AS v(key)
WHERE NOT EXISTS (
  SELECT 1 FROM permissions p WHERE p.permission_key = v.key
);

CREATE TABLE IF NOT EXISTS finance_categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('income', 'expense')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS finance_transactions (
  id SERIAL PRIMARY KEY,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('income', 'expense')),
  category_id INTEGER NOT NULL REFERENCES finance_categories(id),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  description TEXT,
  reference VARCHAR(100),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  requisition_id INTEGER,
  recorded_by INTEGER NOT NULL REFERENCES members(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS requisitions (
  id SERIAL PRIMARY KEY,
  requester_id INTEGER NOT NULL REFERENCES members(id),
  category_id INTEGER NOT NULL REFERENCES finance_categories(id),
  title VARCHAR(200) NOT NULL,
  description TEXT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  needed_by DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'disbursed', 'cancelled')),
  reviewed_by INTEGER REFERENCES members(id),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  disbursed_by INTEGER REFERENCES members(id),
  disbursed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE finance_transactions
  ADD CONSTRAINT finance_transactions_requisition_fk
  FOREIGN KEY (requisition_id) REFERENCES requisitions(id);

CREATE TABLE IF NOT EXISTS finance_audit_logs (
  id SERIAL PRIMARY KEY,
  actor_id INTEGER NOT NULL REFERENCES members(id),
  entity_type VARCHAR(50) NOT NULL,
  entity_id INTEGER NOT NULL,
  action VARCHAR(50) NOT NULL,
  previous_values JSONB,
  new_values JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_requisitions_requester ON requisitions (requester_id);
CREATE INDEX IF NOT EXISTS idx_requisitions_status ON requisitions (status);
CREATE INDEX IF NOT EXISTS idx_finance_transactions_date ON finance_transactions (transaction_date DESC);

INSERT INTO finance_categories (name, kind) VALUES
  ('Tithes', 'income'),
  ('Offerings', 'income'),
  ('Donations', 'income'),
  ('Events', 'expense'),
  ('Outreach', 'expense'),
  ('Equipment', 'expense'),
  ('Welfare', 'expense'),
  ('Administration', 'expense')
ON CONFLICT (name) DO NOTHING;

COMMIT;
