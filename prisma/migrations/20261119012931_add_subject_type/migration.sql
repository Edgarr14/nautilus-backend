-- CreateEnum
CREATE TYPE "SubjectType" AS ENUM ('MANDATORY', 'ELECTIVE');

-- AlterTable
ALTER TABLE "subjects" ADD COLUMN     "type" "SubjectType" NOT NULL DEFAULT 'MANDATORY';
