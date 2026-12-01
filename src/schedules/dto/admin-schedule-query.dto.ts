import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

export class AdminScheduleQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    semester?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    mentionId?: number;
}