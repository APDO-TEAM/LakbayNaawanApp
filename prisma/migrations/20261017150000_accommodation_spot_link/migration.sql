-- Link an accommodation to the tourist spot it belongs to (Revision Report v2 §6.6).
ALTER TABLE "Accommodation" ADD COLUMN "spotId" TEXT;
CREATE INDEX "Accommodation_spotId_idx" ON "Accommodation"("spotId");
ALTER TABLE "Accommodation" ADD CONSTRAINT "Accommodation_spotId_fkey" FOREIGN KEY ("spotId") REFERENCES "TouristSpot"("id") ON DELETE SET NULL ON UPDATE CASCADE;
