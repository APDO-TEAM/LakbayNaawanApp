-- Travel Guide per tourist spot: ordered rides from Naawan Bus Terminal (#163/#164)
CREATE TABLE "SpotTravelGuide" (
    "id" TEXT NOT NULL,
    "spotId" TEXT NOT NULL,
    "estimatedTravelTime" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SpotTravelGuide_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SpotTravelGuideStep" (
    "id" TEXT NOT NULL,
    "guideId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "transportType" "TransportType" NOT NULL,
    "instruction" TEXT NOT NULL,
    "boardingLocation" TEXT NOT NULL,
    "dropOffLocation" TEXT NOT NULL,
    "fareRouteId" TEXT,
    "fare" DOUBLE PRECISION,

    CONSTRAINT "SpotTravelGuideStep_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SpotTravelGuide_spotId_key" ON "SpotTravelGuide"("spotId");
CREATE INDEX "SpotTravelGuideStep_guideId_order_idx" ON "SpotTravelGuideStep"("guideId", "order");
CREATE INDEX "SpotTravelGuideStep_fareRouteId_idx" ON "SpotTravelGuideStep"("fareRouteId");

ALTER TABLE "SpotTravelGuide" ADD CONSTRAINT "SpotTravelGuide_spotId_fkey" FOREIGN KEY ("spotId") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SpotTravelGuideStep" ADD CONSTRAINT "SpotTravelGuideStep_guideId_fkey" FOREIGN KEY ("guideId") REFERENCES "SpotTravelGuide"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SpotTravelGuideStep" ADD CONSTRAINT "SpotTravelGuideStep_fareRouteId_fkey" FOREIGN KEY ("fareRouteId") REFERENCES "TransportRoute"("id") ON DELETE SET NULL ON UPDATE CASCADE;
