INSERT INTO permissions (permission_key)
VALUES ('finance.manage'), ('requisitions.create'), ('requisitions.view')
ON CONFLICT (permission_key) DO NOTHING;

ALTER TABLE requisitions
  DROP CONSTRAINT IF EXISTS requisitions_status_check;

ALTER TABLE requisitions
  ADD CONSTRAINT requisitions_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'paid', 'cancelled'));

CREATE UNIQUE INDEX IF NOT EXISTS finance_transactions_requisition_unique
  ON finance_transactions (requisition_id)
  WHERE requisition_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS finance_transactions_date_idx
  ON finance_transactions (transaction_date DESC, id DESC);

CREATE INDEX IF NOT EXISTS finance_audit_logs_entity_idx
  ON finance_audit_logs (entity_type, entity_id, created_at DESC);

CREATE OR REPLACE FUNCTION enforce_treasurer_is_leader()
RETURNS trigger AS $$
BEGIN
  IF EXISTS (
       SELECT 1 FROM permissions
       WHERE id = NEW.permission_id
         AND permission_key = 'finance.manage'
     )
     AND NOT EXISTS (
       SELECT 1 FROM members
       WHERE id = NEW.member_id
         AND role = 'leader'
     ) THEN
    RAISE EXCEPTION 'finance.manage can only be granted to a leader';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS member_permissions_treasurer_leader
  ON member_permissions;

CREATE TRIGGER member_permissions_treasurer_leader
  BEFORE INSERT OR UPDATE ON member_permissions
  FOR EACH ROW
  EXECUTE FUNCTION enforce_treasurer_is_leader();

CREATE OR REPLACE FUNCTION drop_finance_permission_on_demotion()
RETURNS trigger AS $$
BEGIN
  DELETE FROM member_permissions
  WHERE member_id = NEW.id
    AND permission_id = (
      SELECT id FROM permissions WHERE permission_key = 'finance.manage'
    );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS members_drop_treasurer_on_demotion
  ON members;

CREATE TRIGGER members_drop_treasurer_on_demotion
  AFTER UPDATE OF role ON members
  FOR EACH ROW
  WHEN (OLD.role = 'leader' AND NEW.role <> 'leader')
  EXECUTE FUNCTION drop_finance_permission_on_demotion();