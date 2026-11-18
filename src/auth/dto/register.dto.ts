import { Type } from "class-transformer";
import { ArrayUnique, IsArray, IsDate, IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, Min, MinLength } from "class-validator";


export class RegisterDto {
    @IsString()
    @Matches(/^[A-Z]{3,6}-\d{6,10}$/, {
        message: 'El código debe tener el formato CARRERA-CEDULA (ej. INGINF-12345678)',
    })
    studentCode: string

    @IsString()
    @IsNotEmpty()
    firstName: string

    @IsString()
    @IsNotEmpty()
    lastName: string

    @IsEmail()
    email: string

    @Type(() => Date)
    @IsDate()
    birthDate: Date

    @IsString()
    @IsNotEmpty()
    phoneNumber: string

    @IsString()
    @MinLength(6)
    password: string

    @IsOptional()
    @IsInt()
    mentionId?: number

    @IsOptional()
    @IsArray()
    @IsInt({each: true})
    @ArrayUnique()
    approvedSubjectsIds?: number[]
}