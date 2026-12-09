-- AlterTable
ALTER TABLE "Quote" ADD COLUMN     "discountMinor" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN     "discountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "extrasJson" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "extrasMinor" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN     "revisionOfId" UUID;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_revisionOfId_fkey" FOREIGN KEY ("revisionOfId") REFERENCES "Quote"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Бизнес-ограничения, которые не выражаются в schema.prisma.
ALTER TABLE "Quote"
  ADD CONSTRAINT "Quote_discount" CHECK (
    "discountPercent" >= 0 AND "discountPercent" <= 50
    AND "discountMinor" >= 0 AND "discountMinor" <= "subtotalMinor" AND "extrasMinor" >= 0
  );
