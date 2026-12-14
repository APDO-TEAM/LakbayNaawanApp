-- AlterTable
-- Plain-JSON snapshots of a saved itinerary's meal entries and nightly stays,
-- so the shared/printed view survives later edits/deletes of the referenced
-- DiningEstablishment / Accommodation rows. NULL for itineraries saved before
-- this change (they render stops-only, as before).
ALTER TABLE "Itinerary"
  ADD COLUMN "savedMeals" JSONB,
  ADD COLUMN "savedAccommodation" JSONB;

-- AlterTable
-- Activities the tourist selected at each stop, and their whole-group cost.
-- Existing rows get an empty selection and zero cost. (Nullable list column,
-- exactly as Prisma generates for a `String[] @default([])` field, so
-- `prisma migrate` sees no drift.)
ALTER TABLE "ItineraryStop"
  ADD COLUMN "selectedActivityIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "activityCost" DOUBLE PRECISION NOT NULL DEFAULT 0;
