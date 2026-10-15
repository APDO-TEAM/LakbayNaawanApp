-- AlterTable
-- Per-establishment secret for the dining review QR code (Revision Report
-- §15). A database default keeps inserts from older app code working.
ALTER TABLE "DiningEstablishment" ADD COLUMN "reviewToken" TEXT NOT NULL DEFAULT md5((random())::text || (clock_timestamp())::text);

-- CreateIndex
CREATE UNIQUE INDEX "DiningEstablishment_reviewToken_key" ON "DiningEstablishment"("reviewToken");
