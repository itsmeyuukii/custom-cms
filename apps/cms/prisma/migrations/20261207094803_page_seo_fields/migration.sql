-- AlterTable
ALTER TABLE "Page" ADD COLUMN     "canonical" TEXT,
ADD COLUMN     "noindex" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "seoImageId" TEXT;

-- AddForeignKey
ALTER TABLE "Page" ADD CONSTRAINT "Page_seoImageId_fkey" FOREIGN KEY ("seoImageId") REFERENCES "Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
