import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsEmail, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';

export class VoucherSubjectItemDto {
    @IsInt()
    @Min(1)
    subjectId!: number;

    @IsNumber()
    @Min(0)
    @Max(20)
    finalGrade!: number;
}

export class CreateOnboardingVoucherDto {
    @IsString()
    @IsNotEmpty()
    nationalId!: string;

    @IsEmail()
    email!: string;

    @IsString()
    @IsNotEmpty()
    firstName!: string;

    @IsString()
    @IsNotEmpty()
    lastName!: string;

    @IsInt()
    @Min(1)
    careerId!: number;

    @IsOptional()
    @IsInt()
    @Min(1)
    mentionId?: number;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => VoucherSubjectItemDto)
    subjects?: VoucherSubjectItemDto[];
}