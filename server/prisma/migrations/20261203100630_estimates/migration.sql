-- CreateTable
CREATE TABLE "Estimate" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "inputSnapshotJson" JSONB NOT NULL,
    "totalMinor" BIGINT NOT NULL,
    "createdBy" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Estimate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EstimateItem" (
    "id" UUID NOT NULL,
    "estimateId" UUID NOT NULL,
    "productSnapshotJson" JSONB NOT NULL,
    "quantity" DECIMAL(20,10) NOT NULL,
    "unit" "SaleUnit" NOT NULL,
    "packCount" INTEGER,
    "priceMinor" BIGINT NOT NULL,
    "lineTotalMinor" BIGINT NOT NULL,

    CONSTRAINT "EstimateItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Estimate_projectId_createdAt_idx" ON "Estimate"("projectId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Estimate_roomId_version_key" ON "Estimate"("roomId", "version");

-- CreateIndex
CREATE INDEX "EstimateItem_estimateId_idx" ON "EstimateItem"("estimateId");

-- AddForeignKey
ALTER TABLE "Estimate" ADD CONSTRAINT "Estimate_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Estimate" ADD CONSTRAINT "Estimate_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Estimate" ADD CONSTRAINT "Estimate_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EstimateItem" ADD CONSTRAINT "EstimateItem_estimateId_fkey" FOREIGN KEY ("estimateId") REFERENCES "Estimate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Бизнес-ограничения, которые не выражаются в schema.prisma.
ALTER TABLE "Estimate"
  ADD CONSTRAINT "Estimate_version_positive" CHECK ("version" > 0),
  ADD CONSTRAINT "Estimate_total_non_negative" CHECK ("totalMinor" >= 0);
ALTER TABLE "EstimateItem"
  ADD CONSTRAINT "EstimateItem_amounts" CHECK (
    "quantity" > 0 AND "priceMinor" > 0 AND "lineTotalMinor" >= 0
    AND ("packCount" IS NULL OR "packCount" > 0)
  );
