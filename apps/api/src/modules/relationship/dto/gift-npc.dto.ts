import { IsString, MinLength } from 'class-validator';

export class GiftNpcDto {
  @IsString()
  @MinLength(1)
  itemId: string;
}
