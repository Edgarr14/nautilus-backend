/*
  Warnings:

  - A unique constraint covering the columns `[career_id,name]` on the table `mentions` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[career_id,code]` on the table `subjects` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "mentions_name_key";

-- DropIndex
DROP INDEX "subjects_code_key";

-- CreateIndex
CREATE UNIQUE INDEX "mentions_career_id_name_key" ON "mentions"("career_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_career_id_code_key" ON "subjects"("career_id", "code");
