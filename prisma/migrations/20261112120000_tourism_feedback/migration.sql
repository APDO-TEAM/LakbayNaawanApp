-- Naawan Tourism Feedback from the public homepage, seen only by admins (#165)
CREATE TABLE "TourismFeedback" (
    "id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "submissionKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TourismFeedback_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TourismFeedback_submissionKey_key" ON "TourismFeedback"("submissionKey");
CREATE INDEX "TourismFeedback_createdAt_idx" ON "TourismFeedback"("createdAt");
