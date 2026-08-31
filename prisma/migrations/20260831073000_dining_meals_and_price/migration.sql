-- 1. Add the new columns (recommendedMeals is typed against the current enum,
--    which still includes ALL_DAY at this point in the migration).
ALTER TABLE "DiningEstablishment"
  ADD COLUMN "priceMin" INTEGER,
  ADD COLUMN "priceMax" INTEGER,
  ADD COLUMN "recommendedMeals" "DiningCategory"[] NOT NULL DEFAULT ARRAY[]::"DiningCategory"[];

-- 2. Backfill from the columns being retired before they're dropped.
UPDATE "DiningEstablishment" SET
  "recommendedMeals" = CASE "category"
    WHEN 'ALL_DAY' THEN ARRAY['BREAKFAST','LUNCH','DINNER']::"DiningCategory"[]
    ELSE ARRAY["category"]
  END,
  "priceMin" = CASE "priceRange"
    WHEN 'BUDGET' THEN 60
    WHEN 'MID' THEN 150
    WHEN 'HIGH' THEN 300
  END,
  "priceMax" = CASE "priceRange"
    WHEN 'BUDGET' THEN 150
    WHEN 'MID' THEN 300
    WHEN 'HIGH' THEN 600
  END;

-- 3. Drop the index and columns that referenced the retired fields.
DROP INDEX "DiningEstablishment_category_idx";

ALTER TABLE "DiningEstablishment"
  DROP COLUMN "category",
  DROP COLUMN "priceRange";

-- 4. Recreate DiningCategory without ALL_DAY (Postgres can't drop enum values directly).
CREATE TYPE "DiningCategory_new" AS ENUM ('BREAKFAST', 'LUNCH', 'DINNER');

ALTER TABLE "DiningEstablishment"
  ALTER COLUMN "recommendedMeals" DROP DEFAULT,
  ALTER COLUMN "recommendedMeals" TYPE "DiningCategory_new"[]
  USING ("recommendedMeals"::text[]::"DiningCategory_new"[]);

DROP TYPE "DiningCategory";
ALTER TYPE "DiningCategory_new" RENAME TO "DiningCategory";

ALTER TABLE "DiningEstablishment"
  ALTER COLUMN "recommendedMeals" SET DEFAULT ARRAY[]::"DiningCategory"[];

-- 5. Drop the now-unused price-range enum.
DROP TYPE "DiningPriceRange";
