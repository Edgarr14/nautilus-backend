/*
  Warnings:

  - The primary key for the `onboarding_voucher_subjects` table will be changed. If it partially fails, the table could be left without primary key constraint.

*/
-- AlterTable
ALTER TABLE "academic_records" ADD COLUMN     "attempt" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "onboarding_voucher_subjects" DROP CONSTRAINT "onboarding_voucher_subjects_pkey",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "onboarding_voucher_subjects_pkey" PRIMARY KEY ("id");

-- CreateIndex
CREATE INDEX "onboarding_voucher_subjects_voucher_id_subject_id_idx" ON "onboarding_voucher_subjects"("voucher_id", "subject_id");
