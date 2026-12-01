import { Type } from "class-transformer";
import { IsDate, IsNotEmpty, IsOptional, IsString } from "class-validator";


export class CreateAcademicTermDto {

    @IsString()
    @IsNotEmpty()
    name: string;

    @Type(()=> Date)
    @IsDate()
    startDate: Date;

    @Type(()=> Date)
    @IsDate()
    endDate: Date;

    @IsOptional()
    @Type(()=> Date)
    @IsDate()
    enrollmentStartDate: Date;

    @IsOptional()
    @Type(()=> Date)
    @IsDate()
    enrollmentEndDate: Date;
}