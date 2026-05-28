-- Performance indexes for VisitorLog
CREATE INDEX IF NOT EXISTS "VisitorLog_spotId_idx" ON "VisitorLog"("spotId");
CREATE INDEX IF NOT EXISTS "VisitorLog_visitedAt_idx" ON "VisitorLog"("visitedAt" DESC);
CREATE INDEX IF NOT EXISTS "VisitorLog_source_idx" ON "VisitorLog"("source");

-- Performance indexes for Feedback
CREATE INDEX IF NOT EXISTS "Feedback_spotId_idx" ON "Feedback"("spotId");
CREATE INDEX IF NOT EXISTS "Feedback_createdAt_idx" ON "Feedback"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Feedback_sentiment_idx" ON "Feedback"("sentiment");

-- Performance indexes for Notification
CREATE INDEX IF NOT EXISTS "Notification_userId_idx" ON "Notification"("userId");
CREATE INDEX IF NOT EXISTS "Notification_isRead_idx" ON "Notification"("isRead");

-- Performance indexes for AuditLog
CREATE INDEX IF NOT EXISTS "AuditLog_action_idx" ON "AuditLog"("action");
CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx" ON "AuditLog"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "AuditLog_userId_idx" ON "AuditLog"("userId");

-- Performance indexes for TouristSpot
CREATE INDEX IF NOT EXISTS "TouristSpot_status_idx" ON "TouristSpot"("status");
CREATE INDEX IF NOT EXISTS "TouristSpot_categoryId_idx" ON "TouristSpot"("categoryId");
CREATE INDEX IF NOT EXISTS "TouristSpot_featured_idx" ON "TouristSpot"("featured");
CREATE INDEX IF NOT EXISTS "TouristSpot_visitCount_idx" ON "TouristSpot"("visitCount" DESC);
