-- CreateEnum
CREATE TYPE "SaleUnit" AS ENUM ('PACK', 'M2');

-- CreateEnum
CREATE TYPE "FilePurpose" AS ENUM ('PRODUCT_IMAGE', 'PRODUCT_TEXTURE');

-- CreateTable
CREATE TABLE "FileAsset" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "storageKey" VARCHAR(200) NOT NULL,
    "thumbKey" VARCHAR(200) NOT NULL,
    "mimeType" VARCHAR(50) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "checksum" CHAR(64) NOT NULL,
    "purpose" "FilePurpose" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FileAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "brand" VARCHAR(100),
    "sku" VARCHAR(64),
    "category" VARCHAR(100) NOT NULL,
    "description" VARCHAR(2000),
    "priceMinor" BIGINT NOT NULL,
    "saleUnit" "SaleUnit" NOT NULL,
    "packAreaM2" DECIMAL(8,3),
    "defaultWastePercent" DECIMAL(5,2) NOT NULL,
    "imageFileId" UUID,
    "textureFileId" UUID,
    "textureWidthM" DECIMAL(6,3),
    "textureHeightM" DECIMAL(6,3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "searchText" VARCHAR(400) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "phone" VARCHAR(32),
    "email" VARCHAR(254),
    "notes" VARCHAR(2000),
    "searchText" VARCHAR(600) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FileAsset_storageKey_key" ON "FileAsset"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "FileAsset_thumbKey_key" ON "FileAsset"("thumbKey");

-- CreateIndex
CREATE INDEX "FileAsset_companyId_purpose_idx" ON "FileAsset"("companyId", "purpose");

-- CreateIndex
CREATE INDEX "Product_companyId_active_name_idx" ON "Product"("companyId", "active", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Product_companyId_sku_key" ON "Product"("companyId", "sku");

-- CreateIndex
CREATE INDEX "Customer_companyId_archivedAt_name_idx" ON "Customer"("companyId", "archivedAt", "name");

-- AddForeignKey
ALTER TABLE "FileAsset" ADD CONSTRAINT "FileAsset_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_imageFileId_fkey" FOREIGN KEY ("imageFileId") REFERENCES "FileAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_textureFileId_fkey" FOREIGN KEY ("textureFileId") REFERENCES "FileAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Бизнес-ограничения, которые не выражаются в schema.prisma.
ALTER TABLE "Product"
  ADD CONSTRAINT "Product_price_positive" CHECK ("priceMinor" > 0),
  ADD CONSTRAINT "Product_pack_area_positive" CHECK ("packAreaM2" IS NULL OR "packAreaM2" > 0),
  ADD CONSTRAINT "Product_pack_requires_area" CHECK ("saleUnit" <> 'PACK' OR "packAreaM2" IS NOT NULL),
  ADD CONSTRAINT "Product_waste_range" CHECK ("defaultWastePercent" >= 0 AND "defaultWastePercent" <= 50),
  ADD CONSTRAINT "Product_texture_size" CHECK (
    ("textureWidthM" IS NULL) = ("textureHeightM" IS NULL)
    AND ("textureWidthM" IS NULL OR ("textureWidthM" > 0 AND "textureHeightM" > 0))
  );
