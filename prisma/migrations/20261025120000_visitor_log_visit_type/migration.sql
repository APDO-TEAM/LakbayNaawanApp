-- Visitor check-ins for accommodations, and one record for "both" (Revision Report v3 §10)
ALTER TABLE "VisitorLog" ALTER COLUMN "spotId" DROP NOT NULL;
ALTER TABLE "VisitorLog" ADD COLUMN "accommodationId" TEXT;
ALTER TABLE "VisitorLog" ADD COLUMN "visitType" TEXT NOT NULL DEFAULT 'TOURIST_SPOT';

CREATE INDEX "VisitorLog_accommodationId_idx" ON "VisitorLog"("accommodationId");
CREATE INDEX "VisitorLog_visitType_idx" ON "VisitorLog"("visitType");

ALTER TABLE "VisitorLog" ADD CONSTRAINT "VisitorLog_accommodationId_fkey" FOREIGN KEY ("accommodationId") REFERENCES "Accommodation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
