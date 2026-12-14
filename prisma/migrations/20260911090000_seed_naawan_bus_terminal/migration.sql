-- Data-only migration: seeds the "Naawan Bus Terminal" reference location.
-- It's a real TouristSpot row (so it can be a Transport Route endpoint and
-- the fixed origin point for the itinerary generator's first-leg fare
-- lookup), kept in DRAFT status so it never surfaces as a selectable
-- destination on the public destinations page, search, map, or AI itinerary
-- generation (all of which only query PUBLISHED spots).
INSERT INTO "TouristSpot" ("id", "name", "slug", "description", "shortDesc", "address", "lat", "lng", "status", "createdAt", "updatedAt")
VALUES (
  'naawan-bus-terminal',
  'Naawan Bus Terminal',
  'naawan-bus-terminal',
  'The main bus and jeepney terminal in Naawan, Misamis Oriental — the typical starting point for tourists arriving in town.',
  'Main transport terminal in Naawan',
  'Poblacion, Naawan, Misamis Oriental',
  8.4335,
  124.2925,
  'DRAFT',
  now(),
  now()
)
ON CONFLICT ("slug") DO NOTHING;
