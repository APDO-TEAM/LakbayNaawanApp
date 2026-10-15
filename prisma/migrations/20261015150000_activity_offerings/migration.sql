-- CreateTable
-- Activity offered at a destination with that place's own photo/description
-- (Revision Report §17).
CREATE TABLE "ActivityOffering" (
    "id" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "spotId" TEXT NOT NULL,
    "photoUrl" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActivityOffering_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ActivityOffering_activityId_spotId_key" ON "ActivityOffering"("activityId", "spotId");
CREATE INDEX "ActivityOffering_spotId_idx" ON "ActivityOffering"("spotId");

ALTER TABLE "ActivityOffering" ADD CONSTRAINT "ActivityOffering_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ActivityOffering" ADD CONSTRAINT "ActivityOffering_spotId_fkey" FOREIGN KEY ("spotId") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ActivityOffering" ADD CONSTRAINT "ActivityOffering_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: every existing activity<->spot link (and legacy single
-- "associated destination") becomes an active offering.
INSERT INTO "ActivityOffering" ("id", "activityId", "spotId")
SELECT md5(random()::text || "A" || "B"), "A", "B" FROM "_ActivityToTouristSpot"
ON CONFLICT ("activityId", "spotId") DO NOTHING;

INSERT INTO "ActivityOffering" ("id", "activityId", "spotId")
SELECT md5(random()::text || "id" || "associatedSpotId"), "id", "associatedSpotId" FROM "Activity" WHERE "associatedSpotId" IS NOT NULL
ON CONFLICT ("activityId", "spotId") DO NOTHING;

-- Keep the plain relation consistent with the offerings.
INSERT INTO "_ActivityToTouristSpot" ("A", "B")
SELECT "activityId", "spotId" FROM "ActivityOffering"
ON CONFLICT DO NOTHING;
