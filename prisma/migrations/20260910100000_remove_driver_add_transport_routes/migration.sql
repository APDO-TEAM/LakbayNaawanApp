-- AlterEnum
ALTER TYPE "TransportType" ADD VALUE 'JEEPNEY';

-- AlterTable
ALTER TABLE "TouristSpot" ADD COLUMN     "themes" "ItineraryTheme"[] DEFAULT ARRAY[]::"ItineraryTheme"[];

-- DropTable
DROP TABLE "Driver";

-- DropTable
DROP TABLE "TransportFare";

-- DropEnum
DROP TYPE "DriverAvailability";

-- CreateTable
CREATE TABLE "TransportRoute" (
    "id" TEXT NOT NULL,
    "fromSpotId" TEXT NOT NULL,
    "toSpotId" TEXT NOT NULL,
    "transportType" "TransportType" NOT NULL,
    "fare" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransportRoute_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TransportRoute_fromSpotId_idx" ON "TransportRoute"("fromSpotId");

-- CreateIndex
CREATE INDEX "TransportRoute_toSpotId_idx" ON "TransportRoute"("toSpotId");

-- CreateIndex
CREATE UNIQUE INDEX "TransportRoute_fromSpotId_toSpotId_transportType_key" ON "TransportRoute"("fromSpotId", "toSpotId", "transportType");

-- AddForeignKey
ALTER TABLE "TransportRoute" ADD CONSTRAINT "TransportRoute_fromSpotId_fkey" FOREIGN KEY ("fromSpotId") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRoute" ADD CONSTRAINT "TransportRoute_toSpotId_fkey" FOREIGN KEY ("toSpotId") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
