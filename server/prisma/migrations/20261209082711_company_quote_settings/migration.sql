-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "defaultTerms" VARCHAR(1000),
ADD COLUMN     "quoteValidityDays" INTEGER NOT NULL DEFAULT 14;

ALTER TABLE "Company"
  ADD CONSTRAINT "Company_quote_validity" CHECK ("quoteValidityDays" BETWEEN 1 AND 90);
