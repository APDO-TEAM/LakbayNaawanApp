-- Multiple photos and activity details per offering (Revision Report v2 §5.2).
ALTER TABLE "ActivityOffering" ADD COLUMN "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "ActivityOffering" ADD COLUMN "whatToExpect" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "suitableFor" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "bestTimeToVisit" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "whatToBring" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "accessInfo" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "safetyReminders" TEXT;
UPDATE "ActivityOffering" SET "photoUrls" = ARRAY["photoUrl"] WHERE "photoUrl" IS NOT NULL;
