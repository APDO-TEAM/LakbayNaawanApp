-- Per-accommodation review QR secret (Revision Report v2 §4). DB default
-- keeps inserts from older app code working.
ALTER TABLE "Accommodation" ADD COLUMN "reviewToken" TEXT NOT NULL DEFAULT md5((random())::text || (clock_timestamp())::text);
CREATE UNIQUE INDEX "Accommodation_reviewToken_key" ON "Accommodation"("reviewToken");
