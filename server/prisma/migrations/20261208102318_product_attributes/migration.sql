-- CreateEnum
CREATE TYPE "Availability" AS ENUM ('IN_STOCK', 'ON_ORDER');

-- AlterTable
ALTER TABLE "Product"
  ADD COLUMN "availability" "Availability" NOT NULL DEFAULT 'IN_STOCK',
  ADD COLUMN "pricePerM2Minor" BIGINT,
  ADD COLUMN "thicknessMm" DECIMAL(5,2),
  ADD COLUMN "wearClass" VARCHAR(20);

-- Заполнить цену м² у существующих товаров, затем сделать колонку обязательной.
UPDATE "Product" SET "pricePerM2Minor" = CASE
  WHEN "saleUnit" = 'PACK' THEN ROUND("priceMinor" / "packAreaM2")::BIGINT
  ELSE "priceMinor"
END;

ALTER TABLE "Product" ALTER COLUMN "pricePerM2Minor" SET NOT NULL;
ALTER TABLE "Product"
  ADD CONSTRAINT "Product_thickness_positive" CHECK ("thicknessMm" IS NULL OR "thicknessMm" > 0);
