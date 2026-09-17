-- Data-only migration: corrects seed coordinates that were placed outside
-- Naawan's real municipal boundary (only discoverable once the boundary
-- check itself became accurate — see the isWithinNaawan() polygon rewrite).
-- Each new value was verified with a point-in-polygon test against the
-- actual PSGC barangay boundaries before being chosen here.

-- TouristSpot
UPDATE "TouristSpot" SET "lat" = 8.4259, "lng" = 124.2961 WHERE "slug" = 'naawan-white-beach';
UPDATE "TouristSpot" SET "lat" = 8.4479, "lng" = 124.3193 WHERE "slug" = 'mount-naawan-trail';
UPDATE "TouristSpot" SET "lat" = 8.4337, "lng" = 124.2985 WHERE "slug" = 'naawan-heritage-church';
UPDATE "TouristSpot" SET "lat" = 8.4392, "lng" = 124.3335 WHERE "slug" = 'balingasag-natural-spring';
UPDATE "TouristSpot" SET "lat" = 8.4225, "lng" = 124.2954 WHERE "slug" = 'iponan-cove';
UPDATE "TouristSpot" SET "lat" = 8.4213, "lng" = 124.3227 WHERE "slug" = 'naawan-eco-adventure-park';
UPDATE "TouristSpot" SET "lat" = 8.4335, "lng" = 124.2970 WHERE "slug" = 'naawan-cultural-center';
UPDATE "TouristSpot" SET "lat" = 8.4496, "lng" = 124.3014 WHERE "slug" = 'macajalar-bay-overlook';
UPDATE "TouristSpot" SET "lat" = 8.4025, "lng" = 124.3520 WHERE "slug" = 'naawan-marine-sanctuary';
UPDATE "TouristSpot" SET "lat" = 8.4176, "lng" = 124.3188 WHERE "slug" = 'naawan-mangrove-boardwalk';
UPDATE "TouristSpot" SET "lat" = 8.4229, "lng" = 124.2966 WHERE "slug" = 'linggang-falls';
UPDATE "TouristSpot" SET "lat" = 8.4310, "lng" = 124.2980 WHERE "slug" = 'naawan-fish-port-view';
UPDATE "TouristSpot" SET "lat" = 8.4219, "lng" = 124.3655 WHERE "slug" = 'tagbalogo-ridge-camp';

-- DiningEstablishment
UPDATE "DiningEstablishment" SET "lat" = 8.4304, "lng" = 124.2997 WHERE "slug" = 'naawan-public-market-carinderia-row';
UPDATE "DiningEstablishment" SET "lat" = 8.4315, "lng" = 124.2953 WHERE "slug" = 'seafront-grill-restaurant';
UPDATE "DiningEstablishment" SET "lat" = 8.4296, "lng" = 124.2962 WHERE "slug" = 'aling-nenas-breakfast-turo-turo';
UPDATE "DiningEstablishment" SET "lat" = 8.4174, "lng" = 124.3129 WHERE "slug" = 'barangay-imelda-lechon-manok';
UPDATE "DiningEstablishment" SET "lat" = 8.4285, "lng" = 124.2989 WHERE "slug" = 'naawan-fishermens-kainan';
UPDATE "DiningEstablishment" SET "lat" = 8.4007, "lng" = 124.3831 WHERE "slug" = 'hilltop-viewdeck-cafe';
UPDATE "DiningEstablishment" SET "lat" = 8.4316, "lng" = 124.2997 WHERE "slug" = 'manang-corings-dinuguan-at-puto';
UPDATE "DiningEstablishment" SET "lat" = 8.4334, "lng" = 124.2959 WHERE "slug" = 'seaside-night-market-naawan';
