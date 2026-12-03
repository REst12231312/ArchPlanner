-- CreateEnum
CREATE TYPE "SurfaceType" AS ENUM ('FLOOR');

-- CreateTable
CREATE TABLE "MaterialAssignment" (
    "id" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "surfaceType" "SurfaceType" NOT NULL,
    "productId" UUID NOT NULL,
    "textureScaleX" DECIMAL(5,2) NOT NULL DEFAULT 1,
    "textureScaleY" DECIMAL(5,2) NOT NULL DEFAULT 1,
    "rotationDeg" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MaterialAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MaterialAssignment_productId_idx" ON "MaterialAssignment"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialAssignment_roomId_surfaceType_key" ON "MaterialAssignment"("roomId", "surfaceType");

-- AddForeignKey
ALTER TABLE "MaterialAssignment" ADD CONSTRAINT "MaterialAssignment_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialAssignment" ADD CONSTRAINT "MaterialAssignment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Бизнес-ограничения, которые не выражаются в schema.prisma.
ALTER TABLE "MaterialAssignment"
  ADD CONSTRAINT "MaterialAssignment_scale_positive" CHECK ("textureScaleX" > 0 AND "textureScaleY" > 0),
  ADD CONSTRAINT "MaterialAssignment_rotation_range" CHECK ("rotationDeg" >= 0 AND "rotationDeg" < 360);
