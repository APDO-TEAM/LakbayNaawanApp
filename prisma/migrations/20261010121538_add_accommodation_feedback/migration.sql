-- CreateTable
CREATE TABLE "AccommodationFeedback" (
    "id" TEXT NOT NULL,
    "accommodationId" TEXT NOT NULL,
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

    CONSTRAINT "AccommodationFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AccommodationFeedback_accommodationId_idx" ON "AccommodationFeedback"("accommodationId");

-- CreateIndex
CREATE INDEX "AccommodationFeedback_createdAt_idx" ON "AccommodationFeedback"("createdAt" DESC);

-- AddForeignKey
ALTER TABLE "AccommodationFeedback" ADD CONSTRAINT "AccommodationFeedback_accommodationId_fkey" FOREIGN KEY ("accommodationId") REFERENCES "Accommodation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccommodationFeedback" ADD CONSTRAINT "AccommodationFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
