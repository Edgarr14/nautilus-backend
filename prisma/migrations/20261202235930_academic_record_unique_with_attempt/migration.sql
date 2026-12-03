/*
  Warnings:

  - A unique constraint covering the columns `[user_id,subject_id,academic_term_id,attempt]` on the table `academic_records` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "academic_records_user_id_subject_id_academic_term_id_key";

-- CreateIndex
CREATE UNIQUE INDEX "academic_records_user_id_subject_id_academic_term_id_attemp_key" ON "academic_records"("user_id", "subject_id", "academic_term_id", "attempt");
