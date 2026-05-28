/*
  Warnings:

  - You are about to drop the column `duration` on the `ItineraryStop` table. All the data in the column will be lost.
  - You are about to drop the column `scheduledTime` on the `ItineraryStop` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "Itinerary" DROP CONSTRAINT "Itinerary_userId_fkey";

-- DropForeignKey
ALTER TABLE "TourismCircuitStop" DROP CONSTRAINT "TourismCircuitStop_circuitId_fkey";

-- DropForeignKey
ALTER TABLE "TourismCircuitStop" DROP CONSTRAINT "TourismCircuitStop_spotId_fkey";

-- AlterTable
ALTER TABLE "Itinerary" ALTER COLUMN "isPublic" SET DEFAULT true,
ALTER COLUMN "shareToken" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ItineraryStop" DROP COLUMN "duration",
DROP COLUMN "scheduledTime";

-- AlterTable
ALTER TABLE "TourismCircuit" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "TourismCircuitStop" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "TransportFare" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "EmergencyContact" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "altPhone" TEXT,
    "address" TEXT,
    "availability" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmergencyContact_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "TourismCircuitStop" ADD CONSTRAINT "TourismCircuitStop_circuitId_fkey" FOREIGN KEY ("circuitId") REFERENCES "TourismCircuit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourismCircuitStop" ADD CONSTRAINT "TourismCircuitStop_spotId_fkey" FOREIGN KEY ("spotId") REFERENCES "TouristSpot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Itinerary" ADD CONSTRAINT "Itinerary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
