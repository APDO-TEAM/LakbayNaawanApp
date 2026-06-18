-- CreateEnum
CREATE TYPE "DiningCategory" AS ENUM ('BREAKFAST', 'LUNCH', 'DINNER', 'ALL_DAY');

-- CreateEnum
CREATE TYPE "DiningPriceRange" AS ENUM ('BUDGET', 'MID', 'HIGH');

-- CreateEnum
CREATE TYPE "DiningAvailability" AS ENUM ('AVAILABLE', 'NOT_AVAILABLE');

-- CreateEnum
CREATE TYPE "DriverAvailability" AS ENUM ('AVAILABLE', 'BOOKED', 'INACTIVE');

-- CreateTable
CREATE TABLE "DiningEstablishment" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "shortDesc" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "barangay" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "coverImage" TEXT,
    "category" "DiningCategory" NOT NULL DEFAULT 'ALL_DAY',
    "priceRange" "DiningPriceRange" NOT NULL DEFAULT 'BUDGET',
    "availability" "DiningAvailability" NOT NULL DEFAULT 'AVAILABLE',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "contactPhone" TEXT,
    "website" TEXT,
    "facebookUrl" TEXT,
    "googleMapsUrl" TEXT,
    "specialties" TEXT,
    "notes" TEXT,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiningEstablishment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiningImage" (
    "id" TEXT NOT NULL,
    "diningId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiningImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Driver" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "vehicleType" TEXT NOT NULL,
    "vehiclePlate" TEXT,
    "feePerDay" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "availability" "DriverAvailability" NOT NULL DEFAULT 'AVAILABLE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DiningEstablishment_slug_key" ON "DiningEstablishment"("slug");

-- CreateIndex
CREATE INDEX "DiningEstablishment_availability_idx" ON "DiningEstablishment"("availability");

-- CreateIndex
CREATE INDEX "DiningEstablishment_category_idx" ON "DiningEstablishment"("category");

-- CreateIndex
CREATE INDEX "DiningEstablishment_featured_idx" ON "DiningEstablishment"("featured");

-- CreateIndex
CREATE INDEX "Driver_availability_idx" ON "Driver"("availability");

-- AddForeignKey
ALTER TABLE "DiningImage" ADD CONSTRAINT "DiningImage_diningId_fkey" FOREIGN KEY ("diningId") REFERENCES "DiningEstablishment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
