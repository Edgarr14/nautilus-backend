import { Type } from "class-transformer"
import { IsDate, IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MinLength } from "class-validator"


export class CreateTeacherDto {

    @IsString()
    @Matches(/^\d{6,10}$/, { message: 'La cédula debe contener entre 6 y 10 dígitos numéricos' })
    nationalId: string

    @IsString()
    @IsNotEmpty()
    firstName: string

    @IsString()
    @IsNotEmpty()
    lastName: string

    @IsEmail()
    email: string

    @IsString()
    @IsNotEmpty()
    phoneNumber: string

    @Type(()=> Date)
    @IsDate()
    birthDate: Date

    @IsOptional()
    @IsString()
    @MinLength(6)
    password: string
}