-- Naawan Tourism Feedback: optional 1–5 rating and a feedback type (#244)
ALTER TABLE "TourismFeedback" ADD COLUMN "rating" INTEGER;
ALTER TABLE "TourismFeedback" ADD COLUMN "feedbackType" TEXT;
