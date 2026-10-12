-- AlterTable
-- Which city (if any) the tourist picked on the Starting Location step's
-- "Coming from Outside Naawan" -> "Major City" path, so a saved itinerary can
-- re-look-up and show that city's current Travel Guide.
ALTER TABLE "Itinerary" ADD COLUMN "originCity" TEXT;
