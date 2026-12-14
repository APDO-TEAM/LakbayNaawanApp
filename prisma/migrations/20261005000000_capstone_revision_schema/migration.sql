-- CreateEnum
CREATE TYPE "DiningImageType" AS ENUM ('GENERAL', 'MENU');

-- CreateEnum
CREATE TYPE "AccommodationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ApplicationEstablishmentType" AS ENUM ('DESTINATION', 'DINING', 'ACCOMMODATION');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "associatedSpotId" TEXT,
ADD COLUMN     "coverImage" TEXT,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "price" DOUBLE PRECISION,
ADD COLUMN     "scheduleInfo" TEXT;

-- AlterTable
ALTER TABLE "DiningEstablishment" ADD COLUMN     "avgWaitMinutes" INTEGER,
ADD COLUMN     "closingTime" TEXT,
ADD COLUMN     "managerId" TEXT,
ADD COLUMN     "openingTime" TEXT;

-- AlterTable
ALTER TABLE "DiningImage" ADD COLUMN     "imageType" "DiningImageType" NOT NULL DEFAULT 'GENERAL';

-- AlterTable
ALTER TABLE "TouristSpot" ADD COLUMN     "isCertified" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "phoneVerified" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ActivityImage" (
    "id" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityAdvertisement" (
    "id" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityAdvertisement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiningFeedback" (
    "id" TEXT NOT NULL,
    "diningId" TEXT NOT NULL,
    "userId" TEXT,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "sentiment" "FeedbackSentiment" NOT NULL DEFAULT 'NEUTRAL',
    "visitorName" TEXT,
    "isApproved" BOOLEAN NOT NULL DEFAULT false,
    "isReviewed" BOOLEAN NOT NULL DEFAULT false,
    "managerReply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiningFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiningTag" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiningTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Accommodation" (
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
    "status" "AccommodationStatus" NOT NULL DEFAULT 'DRAFT',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "website" TEXT,
    "facebookUrl" TEXT,
    "googleMapsUrl" TEXT,
    "managerId" TEXT,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Accommodation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccommodationImage" (
    "id" TEXT NOT NULL,
    "accommodationId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccommodationImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoomType" (
    "id" TEXT NOT NULL,
    "accommodationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "capacity" INTEGER NOT NULL DEFAULT 2,
    "pricePerNight" DOUBLE PRECISION NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoomType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EstablishmentApplication" (
    "id" TEXT NOT NULL,
    "establishmentType" "ApplicationEstablishmentType" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "shortDesc" TEXT,
    "address" TEXT NOT NULL,
    "barangay" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "contactPhone" TEXT,
    "applicantName" TEXT NOT NULL,
    "applicantEmail" TEXT NOT NULL,
    "applicantPhone" TEXT,
    "businessPermitKey" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdEntityId" TEXT,
    "managerCredentialsEmailSent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EstablishmentApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TravelGuide" (
    "id" TEXT NOT NULL,
    "originCity" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "mapImageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TravelGuide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TravelGuideStep" (
    "id" TEXT NOT NULL,
    "travelGuideId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "transportType" TEXT,
    "estimatedDuration" TEXT,
    "estimatedFare" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TravelGuideStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_DiningEstablishmentToDiningTag" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_DiningEstablishmentToDiningTag_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_DiningEstablishmentToTouristSpot" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_DiningEstablishmentToTouristSpot_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_AccommodationToAmenity" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_AccommodationToAmenity_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "ActivityAdvertisement_isActive_idx" ON "ActivityAdvertisement"("isActive");

-- CreateIndex
CREATE INDEX "ActivityAdvertisement_startAt_endAt_idx" ON "ActivityAdvertisement"("startAt", "endAt");

-- CreateIndex
CREATE INDEX "DiningFeedback_diningId_idx" ON "DiningFeedback"("diningId");

-- CreateIndex
CREATE INDEX "DiningFeedback_createdAt_idx" ON "DiningFeedback"("createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "DiningTag_name_key" ON "DiningTag"("name");

-- CreateIndex
CREATE UNIQUE INDEX "DiningTag_slug_key" ON "DiningTag"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Accommodation_slug_key" ON "Accommodation"("slug");

-- CreateIndex
CREATE INDEX "Accommodation_status_idx" ON "Accommodation"("status");

-- CreateIndex
CREATE INDEX "Accommodation_featured_idx" ON "Accommodation"("featured");

-- CreateIndex
CREATE INDEX "EstablishmentApplication_status_idx" ON "EstablishmentApplication"("status");

-- CreateIndex
CREATE INDEX "EstablishmentApplication_establishmentType_idx" ON "EstablishmentApplication"("establishmentType");

-- CreateIndex
CREATE UNIQUE INDEX "TravelGuide_originCity_key" ON "TravelGuide"("originCity");

-- CreateIndex
CREATE INDEX "_DiningEstablishmentToDiningTag_B_index" ON "_DiningEstablishmentToDiningTag"("B");

-- CreateIndex
CREATE INDEX "_DiningEstablishmentToTouristSpot_B_index" ON "_DiningEstablishmentToTouristSpot"("B");

-- CreateIndex
CREATE INDEX "_AccommodationToAmenity_B_index" ON "_AccommodationToAmenity"("B");

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_associatedSpotId_fkey" FOREIGN KEY ("associatedSpotId") REFERENCES "TouristSpot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityImage" ADD CONSTRAINT "ActivityImage_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityAdvertisement" ADD CONSTRAINT "ActivityAdvertisement_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiningEstablishment" ADD CONSTRAINT "DiningEstablishment_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiningFeedback" ADD CONSTRAINT "DiningFeedback_diningId_fkey" FOREIGN KEY ("diningId") REFERENCES "DiningEstablishment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiningFeedback" ADD CONSTRAINT "DiningFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Accommodation" ADD CONSTRAINT "Accommodation_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccommodationImage" ADD CONSTRAINT "AccommodationImage_accommodationId_fkey" FOREIGN KEY ("accommodationId") REFERENCES "Accommodation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomType" ADD CONSTRAINT "RoomType_accommodationId_fkey" FOREIGN KEY ("accommodationId") REFERENCES "Accommodation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EstablishmentApplication" ADD CONSTRAINT "EstablishmentApplication_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TravelGuideStep" ADD CONSTRAINT "TravelGuideStep_travelGuideId_fkey" FOREIGN KEY ("travelGuideId") REFERENCES "TravelGuide"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DiningEstablishmentToDiningTag" ADD CONSTRAINT "_DiningEstablishmentToDiningTag_A_fkey" FOREIGN KEY ("A") REFERENCES "DiningEstablishment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DiningEstablishmentToDiningTag" ADD CONSTRAINT "_DiningEstablishmentToDiningTag_B_fkey" FOREIGN KEY ("B") REFERENCES "DiningTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DiningEstablishmentToTouristSpot" ADD CONSTRAINT "_DiningEstablishmentToTouristSpot_A_fkey" FOREIGN KEY ("A") REFERENCES "DiningEstablishment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DiningEstablishmentToTouristSpot" ADD CONSTRAINT "_DiningEstablishmentToTouristSpot_B_fkey" FOREIGN KEY ("B") REFERENCES "TouristSpot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AccommodationToAmenity" ADD CONSTRAINT "_AccommodationToAmenity_A_fkey" FOREIGN KEY ("A") REFERENCES "Accommodation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AccommodationToAmenity" ADD CONSTRAINT "_AccommodationToAmenity_B_fkey" FOREIGN KEY ("B") REFERENCES "Amenity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

