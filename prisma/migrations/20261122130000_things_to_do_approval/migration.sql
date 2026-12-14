-- Things to Do with Admin approval (#246): each activity has its own name (no category needed),
-- a review status with a rejection reason, a combined Visitor Tips field, and soft deletion.
ALTER TABLE "ActivityOffering" ALTER COLUMN "activityId" DROP NOT NULL;
ALTER TABLE "ActivityOffering" ADD COLUMN "name" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "visitorTips" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "approvalStatus" TEXT NOT NULL DEFAULT 'PENDING';
ALTER TABLE "ActivityOffering" ADD COLUMN "rejectionReason" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "ActivityOffering" ADD COLUMN "reviewedById" TEXT;
ALTER TABLE "ActivityOffering" ADD COLUMN "deletedAt" TIMESTAMP(3);
-- Existing activities keep their category's name; they wait for review (none is approved automatically)
UPDATE "ActivityOffering" o SET "name" = a."name" FROM "Activity" a WHERE a.id = o."activityId" AND o."name" IS NULL;
UPDATE "ActivityOffering" SET "visitorTips" = NULLIF(CONCAT_WS(E'\n', NULLIF("whatToBring", ''), NULLIF("safetyReminders", '')), '') WHERE "visitorTips" IS NULL;
CREATE INDEX "ActivityOffering_approvalStatus_idx" ON "ActivityOffering"("approvalStatus");
