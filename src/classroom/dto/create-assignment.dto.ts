import { Type } from 'class-transformer';
import {
  IsDate,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAssignmentDto {
  @IsString()
  @IsNotEmpty({ message: 'El título de la evaluación es obligatorio.' })
  @MaxLength(180)
  title: string;

  @IsString()
  @IsNotEmpty({ message: 'La descripción o instrucciones son obligatorias.' })
  description: string;

  @Type(() => Date)
  @IsDate({ message: 'dueDate debe ser una fecha válida (ej. 2026-12-05T23:59:00Z).' })
  dueDate: Date;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(20)
  maxScore?: number = 20;

  @Type(() => Number)
  @IsNumber()
  @Min(1, { message: 'El porcentaje mínimo es 1%.' })
  @Max(100, { message: 'El porcentaje máximo es 100%.' })
  weightPct: number;
}