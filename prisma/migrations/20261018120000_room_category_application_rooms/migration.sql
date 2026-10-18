-- Revision Report v2 §6.1/6.2: room category, and rooms listed on accommodation applications
ALTER TABLE "RoomType" ADD COLUMN "category" TEXT;
ALTER TABLE "EstablishmentApplication" ADD COLUMN "rooms" JSONB NOT NULL DEFAULT '[]';
