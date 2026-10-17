-- "New" indicator for establishment applications (Revision Report v2 §7).
ALTER TABLE "EstablishmentApplication" ADD COLUMN "seenByAdminAt" TIMESTAMP(3);
-- Existing applications are not new.
UPDATE "EstablishmentApplication" SET "seenByAdminAt" = "createdAt";
