import { ArrayNotEmpty, IsArray, IsInt } from "class-validator";

export class CreateEnrollmentDto {
    @IsArray()
    @ArrayNotEmpty({message: 'Debes seleccionar al menos una sección para inscribir'})
    @IsInt({each: true})
    sectionIds: number[];
}