import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreatePostDto {
  @IsString()
  @IsNotEmpty({ message: 'El título de la publicación es obligatorio.' })
  @MaxLength(180)
  title: string;

  @IsString()
  @IsNotEmpty({ message: 'El contenido de la publicación es obligatorio.' })
  content: string;
}