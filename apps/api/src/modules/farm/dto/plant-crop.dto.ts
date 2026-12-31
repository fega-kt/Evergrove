import { IsString, MinLength } from 'class-validator';

export class PlantCropDto {
  @IsString()
  @MinLength(1)
  cropId: string;
}
