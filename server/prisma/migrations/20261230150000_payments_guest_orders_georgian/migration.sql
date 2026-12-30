-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CARD', 'INSTALLMENT', 'COD');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "descriptionKa" TEXT,
ADD COLUMN     "nameKa" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "descriptionKa" TEXT,
ADD COLUMN     "nameKa" TEXT,
ADD COLUMN     "shortDescriptionKa" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "bankOrderId" TEXT,
ADD COLUMN     "installmentMonths" INTEGER,
ADD COLUMN     "locale" TEXT NOT NULL DEFAULT 'ka',
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "paymentExpiresAt" TIMESTAMP(3),
ADD COLUMN     "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CARD',
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "paymentUrl" TEXT,
ALTER COLUMN "userId" DROP NOT NULL,
ALTER COLUMN "paymentLast4" DROP NOT NULL,
ALTER COLUMN "paymentBrand" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Order_bankOrderId_key" ON "Order"("bankOrderId");

-- CreateIndex
CREATE INDEX "Order_paymentStatus_paymentExpiresAt_idx" ON "Order"("paymentStatus", "paymentExpiresAt");


-- Orders that already exist went through the old checkout, which only created paid orders.
UPDATE "Order" SET "paymentStatus" = 'PAID', "paidAt" = "createdAt";

-- Georgian names for the starter categories (only where none is set; editable in the admin panel).
UPDATE "Category" AS c SET "nameKa" = v.name FROM (VALUES
  ('electronics', 'ელექტრონიკა'),
  ('smartphones', 'სმარტფონები'),
  ('laptops', 'ლეპტოპები'),
  ('tablets', 'პლანშეტები'),
  ('audio', 'აუდიო'),
  ('wearables', 'სმარტ საათები'),
  ('electronics-accessories', 'აქსესუარები'),
  ('fashion', 'მოდა'),
  ('men', 'კაცი'),
  ('women', 'ქალი'),
  ('shoes', 'ფეხსაცმელი'),
  ('fashion-accessories', 'აქსესუარები'),
  ('home-living', 'სახლი და ინტერიერი'),
  ('furniture', 'ავეჯი'),
  ('kitchen', 'სამზარეულო'),
  ('decoration', 'დეკორი'),
  ('lighting', 'განათება'),
  ('sports', 'სპორტი'),
  ('fitness', 'ფიტნესი'),
  ('outdoor', 'ლაშქრობა'),
  ('cycling', 'ველოსპორტი'),
  ('beauty', 'სილამაზე'),
  ('skincare', 'კანის მოვლა'),
  ('haircare', 'თმის მოვლა'),
  ('fragrance', 'პარფიუმერია'),
  ('makeup', 'მაკიაჟი')
) AS v(slug, name)
WHERE c."slug" = v.slug AND c."nameKa" IS NULL;
