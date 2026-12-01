import { IsString, Matches, MinLength } from "class-validator"

export class LoginDto {
    @IsString()
    @Matches(/^[A-Z]{3,6}-\d{6,10}$/, {
        message: 'El código debe tener el formato CARRERA-CEDULA (ej. INGINF-12345678)',
    })
    studentCode: string
    
    @IsString()
    @MinLength(6)
    password:string
}