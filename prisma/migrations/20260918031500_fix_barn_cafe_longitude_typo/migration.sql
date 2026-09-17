-- Data-only migration: "The Barn Cafe" had lng = 115.2924 (Naawan is at
-- ~124.3E — 115E would place it near Malaysia/Borneo, ~900km off; almost
-- certainly a digit-transposition typo from manual data entry). Its stated
-- barangay is Maputi, so it's corrected to a verified point inside Maputi's
-- real boundary rather than a naive "115 -> 124" digit swap, since that
-- swap alone still lands outside the actual polygon.
UPDATE "DiningEstablishment" SET "lat" = 8.4462, "lng" = 124.3002 WHERE "slug" = 'the-barn-cafe';
