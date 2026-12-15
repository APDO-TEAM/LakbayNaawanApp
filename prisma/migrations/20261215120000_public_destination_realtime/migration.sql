CREATE TABLE public."PublicDestinationRevision" (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  revision bigint NOT NULL DEFAULT 0
);

INSERT INTO public."PublicDestinationRevision" (id)
VALUES (1);

ALTER TABLE public."PublicDestinationRevision" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_read_destination_revision"
  ON public."PublicDestinationRevision"
  FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT ON TABLE public."PublicDestinationRevision" TO anon, authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_publication
    WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'PublicDestinationRevision'
  ) THEN
    ALTER PUBLICATION supabase_realtime
      ADD TABLE public."PublicDestinationRevision";
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.bump_public_destination_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."status"::text = 'PUBLISHED' THEN
      UPDATE public."PublicDestinationRevision"
      SET revision = revision + 1
      WHERE id = 1;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD."status"::text = 'PUBLISHED' THEN
      UPDATE public."PublicDestinationRevision"
      SET revision = revision + 1
      WHERE id = 1;
    END IF;
    RETURN OLD;
  END IF;

  IF OLD."status"::text = 'PUBLISHED' OR NEW."status"::text = 'PUBLISHED' THEN
    UPDATE public."PublicDestinationRevision"
    SET revision = revision + 1
    WHERE id = 1;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bump_public_destination_revision() FROM PUBLIC;

CREATE TRIGGER tourist_spot_public_realtime_revision
  AFTER INSERT OR UPDATE OR DELETE
  ON public."TouristSpot"
  FOR EACH ROW
  EXECUTE FUNCTION public.bump_public_destination_revision();
