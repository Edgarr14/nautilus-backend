-- CreateTable
CREATE TABLE "onboarding_vouchers" (
    "id" SERIAL NOT NULL,
    "verification_code" TEXT NOT NULL,
    "national_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "career_id" INTEGER NOT NULL,
    "mention_id" INTEGER,
    "is_used" BOOLEAN NOT NULL DEFAULT false,
    "used_at" TIMESTAMP(3),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_vouchers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "onboarding_voucher_subjects" (
    "voucher_id" INTEGER NOT NULL,
    "subject_id" INTEGER NOT NULL,
    "final_grade" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "onboarding_voucher_subjects_pkey" PRIMARY KEY ("voucher_id","subject_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_vouchers_verification_code_key" ON "onboarding_vouchers"("verification_code");

-- CreateIndex
CREATE INDEX "onboarding_vouchers_national_id_email_idx" ON "onboarding_vouchers"("national_id", "email");

-- CreateIndex
CREATE INDEX "onboarding_vouchers_is_used_idx" ON "onboarding_vouchers"("is_used");

-- AddForeignKey
ALTER TABLE "onboarding_vouchers" ADD CONSTRAINT "onboarding_vouchers_career_id_fkey" FOREIGN KEY ("career_id") REFERENCES "careers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_vouchers" ADD CONSTRAINT "onboarding_vouchers_mention_id_fkey" FOREIGN KEY ("mention_id") REFERENCES "mentions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_vouchers" ADD CONSTRAINT "onboarding_vouchers_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_voucher_subjects" ADD CONSTRAINT "onboarding_voucher_subjects_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "onboarding_vouchers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_voucher_subjects" ADD CONSTRAINT "onboarding_voucher_subjects_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
