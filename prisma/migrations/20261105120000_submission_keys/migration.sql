-- One key per form submission, so a retry after a dropped connection never saves twice (#155)
ALTER TABLE "Feedback" ADD COLUMN "submissionKey" TEXT;
CREATE UNIQUE INDEX "Feedback_submissionKey_key" ON "Feedback"("submissionKey");
ALTER TABLE "DiningFeedback" ADD COLUMN "submissionKey" TEXT;
CREATE UNIQUE INDEX "DiningFeedback_submissionKey_key" ON "DiningFeedback"("submissionKey");
ALTER TABLE "AccommodationFeedback" ADD COLUMN "submissionKey" TEXT;
CREATE UNIQUE INDEX "AccommodationFeedback_submissionKey_key" ON "AccommodationFeedback"("submissionKey");
ALTER TABLE "VisitorLog" ADD COLUMN "submissionKey" TEXT;
CREATE UNIQUE INDEX "VisitorLog_submissionKey_key" ON "VisitorLog"("submissionKey");
ALTER TABLE "EstablishmentApplication" ADD COLUMN "submissionKey" TEXT;
CREATE UNIQUE INDEX "EstablishmentApplication_submissionKey_key" ON "EstablishmentApplication"("submissionKey");
