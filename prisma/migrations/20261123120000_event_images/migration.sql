-- Events (#266): several images per event (the first is the listing card's primary image), and
-- titles pasted with "styled" Unicode letters (e.g. 𝐍𝐀𝐀𝐖𝐀𝐍 from social media) stored as plain text
-- so every event card uses the same font.
ALTER TABLE "ActivityAdvertisement" ADD COLUMN "imageUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
UPDATE "ActivityAdvertisement" SET "imageUrls" = ARRAY["imageUrl"] WHERE "imageUrl" <> '' AND cardinality("imageUrls") = 0;
UPDATE "ActivityAdvertisement" SET
  "title" = normalize("title", NFKC),
  "description" = normalize("description", NFKC),
  "venue" = normalize("venue", NFKC),
  "organizer" = normalize("organizer", NFKC)
WHERE "title" IS NOT NULL;
