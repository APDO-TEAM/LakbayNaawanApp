-- DropIndex
DROP INDEX "TravelGuide_originCity_key";

-- AlterTable
ALTER TABLE "TravelGuide"
  ADD COLUMN "label" TEXT NOT NULL DEFAULT 'Primary Route',
  ADD COLUMN "googleMapsUrl" TEXT;

-- AlterTable
ALTER TABLE "TravelGuideStep"
  ADD COLUMN "fromLocation" TEXT,
  ADD COLUMN "toLocation" TEXT,
  ADD COLUMN "transferPoint" TEXT,
  ADD COLUMN "bookingUrl" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "TravelGuide_originCity_label_key" ON "TravelGuide"("originCity", "label");

-- CreateIndex
CREATE INDEX "TravelGuide_originCity_idx" ON "TravelGuide"("originCity");
