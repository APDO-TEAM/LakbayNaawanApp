-- "Use same fare for reverse route" (#134); existing routes keep pricing both directions
ALTER TABLE "TransportRoute" ADD COLUMN "isBidirectional" BOOLEAN NOT NULL DEFAULT true;

-- Legs used by generated itineraries that have no registered fare (#134)
CREATE TABLE "MissingFareRoute" (
    "id" TEXT NOT NULL,
    "fromSpotId" TEXT NOT NULL,
    "toSpotId" TEXT NOT NULL,
    "distanceKm" DOUBLE PRECISION,
    "transportType" "TransportType",
    "timesSeen" INTEGER NOT NULL DEFAULT 1,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MissingFareRoute_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MissingFareRoute_fromSpotId_toSpotId_key" ON "MissingFareRoute"("fromSpotId", "toSpotId");
CREATE INDEX "MissingFareRoute_lastSeenAt_idx" ON "MissingFareRoute"("lastSeenAt");

ALTER TABLE "MissingFareRoute" ADD CONSTRAINT "MissingFareRoute_fromSpotId_fkey" FOREIGN KEY ("fromSpotId") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MissingFareRoute" ADD CONSTRAINT "MissingFareRoute_toSpotId_fkey" FOREIGN KEY ("toSpotId") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
