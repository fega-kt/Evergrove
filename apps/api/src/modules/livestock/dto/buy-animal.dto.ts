import { IsString, MinLength } from 'class-validator';

export class BuyAnimalDto {
  @IsString()
  @MinLength(1)
  animalType: string;
}
