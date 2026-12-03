import { Type } from 'class-transformer';
import {
  IsDate,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @Matches(/^[A-Z]{3,6}-\d{6,10}$/, {
    message: 'El código debe tener el formato CARRERA-CEDULA (ej. INGINF-12345678)',
  })
  studentCode!: string;

  @IsString()
  @IsNotEmpty({ message: 'El código de verificación es obligatorio.' })
  verificationCode!: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  firstName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  lastName?: string;

  @IsEmail()
  email!: string;

  @Type(() => Date)
  @IsDate()
  birthDate!: Date;

  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}
