-- Optional review photos (Revision Report v3 §9.3)
ALTER TABLE "Feedback" ADD COLUMN "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "DiningFeedback" ADD COLUMN "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "AccommodationFeedback" ADD COLUMN "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- A dining place at the same physical place as a tourist spot or accommodation (§9.1)
ALTER TABLE "DiningEstablishment" ADD COLUMN "placeSpotId" TEXT;
ALTER TABLE "DiningEstablishment" ADD COLUMN "placeAccommodationId" TEXT;
ALTER TABLE "DiningEstablishment" ADD CONSTRAINT "DiningEstablishment_placeSpotId_fkey" FOREIGN KEY ("placeSpotId") REFERENCES "TouristSpot"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DiningEstablishment" ADD CONSTRAINT "DiningEstablishment_placeAccommodationId_fkey" FOREIGN KEY ("placeAccommodationId") REFERENCES "Accommodation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
