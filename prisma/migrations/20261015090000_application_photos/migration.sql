-- AlterTable
-- Establishment photos (and dining menu photos) uploaded with a public
-- registration (Revision Report §2), copied to the listing on approval.
ALTER TABLE "EstablishmentApplication" ADD COLUMN "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "EstablishmentApplication" ADD COLUMN "menuPhotoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
