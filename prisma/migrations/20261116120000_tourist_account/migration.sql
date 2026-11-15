-- Tourist Account (#177): plans saved to an account (draft or saved, with the planner state) and Saved Places
CREATE TYPE "ItineraryPlanStatus" AS ENUM ('DRAFT', 'SAVED');

ALTER TABLE "Itinerary" ADD COLUMN "planStatus" "ItineraryPlanStatus" NOT NULL DEFAULT 'SAVED';
ALTER TABLE "Itinerary" ADD COLUMN "snapshot" JSONB;
CREATE INDEX "Itinerary_userId_updatedAt_idx" ON "Itinerary"("userId", "updatedAt");

CREATE TABLE "SavedPlace" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "spotId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedPlace_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SavedPlace_userId_spotId_key" ON "SavedPlace"("userId", "spotId");
CREATE INDEX "SavedPlace_spotId_idx" ON "SavedPlace"("spotId");

ALTER TABLE "SavedPlace" ADD CONSTRAINT "SavedPlace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedPlace" ADD CONSTRAINT "SavedPlace_spotId_fkey" FOREIGN KEY ("spotId") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
