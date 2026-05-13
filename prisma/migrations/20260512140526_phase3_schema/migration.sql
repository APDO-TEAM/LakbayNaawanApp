-- Add RESTORE, ASSIGN, UNASSIGN to AuditAction enum
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'RESTORE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ASSIGN';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'UNASSIGN';

-- Add TransportType enum
DO $$ BEGIN
  CREATE TYPE "TransportType" AS ENUM ('HABAL_HABAL', 'TRICYCLE', 'BAJAJ', 'VAN', 'WALKING');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Add isActive to Category
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

-- Add slug + isActive to Amenity
ALTER TABLE "Amenity" ADD COLUMN IF NOT EXISTS "slug" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Amenity" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
UPDATE "Amenity" SET slug = LOWER(REPLACE(REPLACE(name, ' ', '-'), '/', '-')) WHERE slug = '';
CREATE UNIQUE INDEX IF NOT EXISTS "Amenity_slug_key" ON "Amenity"("slug");

-- Add slug + isActive to Activity
ALTER TABLE "Activity" ADD COLUMN IF NOT EXISTS "slug" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Activity" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
UPDATE "Activity" SET slug = LOWER(REPLACE(REPLACE(name, ' ', '-'), '/', '-')) WHERE slug = '';
CREATE UNIQUE INDEX IF NOT EXISTS "Activity_slug_key" ON "Activity"("slug");

-- Add new fields to TouristSpot
ALTER TABLE "TouristSpot" ADD COLUMN IF NOT EXISTS "featured" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TouristSpot" ADD COLUMN IF NOT EXISTS "adultFee" DOUBLE PRECISION;
ALTER TABLE "TouristSpot" ADD COLUMN IF NOT EXISTS "childFee" DOUBLE PRECISION;
ALTER TABLE "TouristSpot" ADD COLUMN IF NOT EXISTS "seniorFee" DOUBLE PRECISION;
ALTER TABLE "TouristSpot" ADD COLUMN IF NOT EXISTS "facebookUrl" TEXT;
ALTER TABLE "TouristSpot" ADD COLUMN IF NOT EXISTS "googleMapsUrl" TEXT;
ALTER TABLE "TouristSpot" ADD COLUMN IF NOT EXISTS "safetyNotes" TEXT;
ALTER TABLE "TouristSpot" ADD COLUMN IF NOT EXISTS "travelTips" TEXT;

-- Add isCover to TouristSpotImage
ALTER TABLE "TouristSpotImage" ADD COLUMN IF NOT EXISTS "isCover" BOOLEAN NOT NULL DEFAULT false;

-- Add isActive to FareRate
ALTER TABLE "FareRate" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;

-- Create TransportFare table
CREATE TABLE IF NOT EXISTS "TransportFare" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "originName" TEXT NOT NULL,
  "destinationName" TEXT NOT NULL,
  "originLat" DOUBLE PRECISION,
  "originLng" DOUBLE PRECISION,
  "destLat" DOUBLE PRECISION,
  "destLng" DOUBLE PRECISION,
  "transportType" "TransportType" NOT NULL,
  "baseFare" DOUBLE PRECISION NOT NULL,
  "farePerPerson" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "durationMinutes" INTEGER,
  "distanceKm" DOUBLE PRECISION,
  "notes" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TransportFare_pkey" PRIMARY KEY ("id")
);

-- Create TourismCircuit table
CREATE TABLE IF NOT EXISTS "TourismCircuit" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT,
  "coverImage" TEXT,
  "color" TEXT NOT NULL DEFAULT '#10b981',
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TourismCircuit_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TourismCircuit_name_key" ON "TourismCircuit"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "TourismCircuit_slug_key" ON "TourismCircuit"("slug");

-- Create TourismCircuitStop table
CREATE TABLE IF NOT EXISTS "TourismCircuitStop" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
  "circuitId" TEXT NOT NULL,
  "spotId" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "notes" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TourismCircuitStop_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TourismCircuitStop_circuitId_spotId_key" UNIQUE ("circuitId", "spotId"),
  CONSTRAINT "TourismCircuitStop_circuitId_sequence_key" UNIQUE ("circuitId", "sequence"),
  CONSTRAINT "TourismCircuitStop_circuitId_fkey" FOREIGN KEY ("circuitId") REFERENCES "TourismCircuit"("id") ON DELETE CASCADE,
  CONSTRAINT "TourismCircuitStop_spotId_fkey" FOREIGN KEY ("spotId") REFERENCES "TouristSpot"("id")
);
