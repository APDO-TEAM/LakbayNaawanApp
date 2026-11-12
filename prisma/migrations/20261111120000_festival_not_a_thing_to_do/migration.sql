-- Festivals are Events, not regular Things to Do (#161). Festival had no tourist spots,
-- offerings or events when reviewed (2026-11-11), so it is only deactivated: managers
-- can't pick it and it isn't shown, and its record is kept.
UPDATE "Activity" SET "isActive" = false WHERE "name" = 'Festival';
