-- CreateEnum
CREATE TYPE "FeeScheduleDayType" AS ENUM ('DAILY', 'WEEKDAY', 'WEEKEND', 'HOLIDAY');

-- CreateTable
CREATE TABLE "EntranceFeeSchedule" (
    "id" TEXT NOT NULL,
    "spotId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dayType" "FeeScheduleDayType" NOT NULL DEFAULT 'DAILY',
    "startTime" TEXT,
    "endTime" TEXT,
    "adultFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "childFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "seniorFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EntranceFeeSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EntranceFeeSchedule_spotId_idx" ON "EntranceFeeSchedule"("spotId");

-- AddForeignKey
ALTER TABLE "EntranceFeeSchedule" ADD CONSTRAINT "EntranceFeeSchedule_spotId_fkey" FOREIGN KEY ("spotId") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
