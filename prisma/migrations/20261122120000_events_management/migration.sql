-- Events Management (#159): events stand on their own (no Things to Do category needed) and keep
-- their actual schedule separate from when they're shown on the website (startAt/endAt).
ALTER TABLE "ActivityAdvertisement" ALTER COLUMN "activityId" DROP NOT NULL;
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "category" TEXT NOT NULL DEFAULT 'OTHER';
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "venue" TEXT;
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "address" TEXT;
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "lat" DOUBLE PRECISION;
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "lng" DOUBLE PRECISION;
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "organizer" TEXT;
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "entranceFee" DOUBLE PRECISION;
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "eventStartAt" TIMESTAMP(3);
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "eventEndAt" TIMESTAMP(3);
-- Existing events keep their dates as their schedule too
UPDATE "ActivityAdvertisement" SET "eventStartAt" = "startAt", "eventEndAt" = "endAt" WHERE "eventStartAt" IS NULL;
CREATE INDEX "ActivityAdvertisement_eventStartAt_idx" ON "ActivityAdvertisement"("eventStartAt");
