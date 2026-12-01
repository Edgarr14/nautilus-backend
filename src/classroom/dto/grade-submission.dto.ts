import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class GradeSubmissionDto {
  @Type(() => Number)
  @IsNumber({}, { message: 'score debe ser un número válido.' })
  @Min(0, { message: 'La calificación no puede ser menor que 0.' })
  score: number;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  textComment?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  voiceNoteDurationSec?: number;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  removeVoiceNote?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  removeAnnotatedImage?: boolean;
}