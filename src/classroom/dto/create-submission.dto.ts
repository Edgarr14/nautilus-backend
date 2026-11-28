import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateSubmissionDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}