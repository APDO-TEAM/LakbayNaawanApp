-- Accommodation type and check-in/out (Revision Report §18.1), room
-- details for the Room Details page and Edit Room modal (§18.6, §18.10).
ALTER TABLE "Accommodation" ADD COLUMN "accommodationType" TEXT;
ALTER TABLE "Accommodation" ADD COLUMN "checkInTime" TEXT;
ALTER TABLE "Accommodation" ADD COLUMN "checkOutTime" TEXT;

ALTER TABLE "RoomType" ADD COLUMN "bedCount" INTEGER;
ALTER TABLE "RoomType" ADD COLUMN "bedType" TEXT;
ALTER TABLE "RoomType" ADD COLUMN "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "RoomType" ADD COLUMN "imageUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "EstablishmentApplication" ADD COLUMN "accommodationType" TEXT;
