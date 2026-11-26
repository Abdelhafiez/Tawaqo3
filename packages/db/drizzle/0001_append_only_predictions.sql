-- CLAUDE.md rule 4: predictions are append-only. Corrections are new versions, never edits.
-- (TRUNCATE is still allowed so local databases can be reset.)
CREATE OR REPLACE FUNCTION predictions_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'predictions are append-only: insert a new version instead of % on prediction %', TG_OP, OLD.id
    USING ERRCODE = 'restrict_violation';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER predictions_no_update_delete
  BEFORE UPDATE OR DELETE ON predictions
  FOR EACH ROW EXECUTE FUNCTION predictions_append_only();
