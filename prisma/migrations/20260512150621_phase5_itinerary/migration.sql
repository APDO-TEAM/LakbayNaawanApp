-- Add ItineraryTheme enum
DO $$ BEGIN
  CREATE TYPE "ItineraryTheme" AS ENUM (
    'COMPLETE_CIRCUIT','NATURE_WATERFALLS','MOUNTAIN_ADVENTURE',
    'RELAXATION_WELLNESS','FOOD_LOCAL','FAMILY_FRIENDLY','BUDGET_FRIENDLY'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Add BudgetStatus enum
DO $$ BEGIN
  CREATE TYPE "BudgetStatus" AS ENUM ('WITHIN_BUDGET','NEAR_LIMIT','OVER_BUDGET');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Make userId nullable (was required before)
ALTER TABLE "Itinerary" ALTER COLUMN "userId" DROP NOT NULL;

-- Add shareToken
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "shareToken" TEXT;
UPDATE "Itinerary" SET "shareToken" = gen_random_uuid()::text WHERE "shareToken" IS NULL;
ALTER TABLE "Itinerary" ALTER COLUMN "shareToken" SET NOT NULL;
ALTER TABLE "Itinerary" ALTER COLUMN "shareToken" SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS "Itinerary_shareToken_key" ON "Itinerary"("shareToken");

-- Add new Itinerary fields
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "theme" "ItineraryTheme" NOT NULL DEFAULT 'COMPLETE_CIRCUIT';
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "startingLocation" TEXT;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "numberOfDays" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "groupSize" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "budget" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "preferredTransport" "TransportType";
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "includeMeals" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "pace" TEXT;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "totalEntranceCost" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "totalTransportCost" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "totalMealCost" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "totalEstimatedCost" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "budgetStatus" "BudgetStatus" NOT NULL DEFAULT 'WITHIN_BUDGET';
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "generationNotes" TEXT;

-- Update ItineraryStop: rename scheduledTime->estimatedArrivalTime, duration->estimatedDurationMinutes
ALTER TABLE "ItineraryStop" ADD COLUMN IF NOT EXISTS "estimatedArrivalTime" TEXT;
UPDATE "ItineraryStop" SET "estimatedArrivalTime" = "scheduledTime" WHERE "estimatedArrivalTime" IS NULL AND "scheduledTime" IS NOT NULL;
ALTER TABLE "ItineraryStop" ADD COLUMN IF NOT EXISTS "estimatedDurationMinutes" INTEGER NOT NULL DEFAULT 120;
UPDATE "ItineraryStop" SET "estimatedDurationMinutes" = COALESCE("duration", 120);
ALTER TABLE "ItineraryStop" ADD COLUMN IF NOT EXISTS "entranceCost" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ItineraryStop" ADD COLUMN IF NOT EXISTS "transportCostFromPrevious" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ItineraryStop" ADD COLUMN IF NOT EXISTS "distanceFromPreviousKm" DOUBLE PRECISION;
