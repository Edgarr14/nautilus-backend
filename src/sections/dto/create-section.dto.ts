import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { DayOfWeek } from '@prisma/client';

export class ScheduleBlockDto {
  @IsEnum(DayOfWeek)
  dayOfWeek: DayOfWeek;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'Formato de hora inválido (HH:mm)' })
  startTime: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'Formato de hora inválido (HH:mm)' })
  endTime: string;

  @IsString()
  @IsNotEmpty()
  classroom: string;
}

export class CreateSectionDto {
  @IsString()
  @IsNotEmpty()
  code: string; // Ej: "A", "B", "C"

  @IsInt()
  subjectId: number;

  @IsInt()
  academicTermId: number;

  @IsOptional()
  @IsUUID()
  userId?: string; // Profesor asignado (opcional)

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @IsString()
  colorHex?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScheduleBlockDto)
  scheduleBlocks: ScheduleBlockDto[];
}