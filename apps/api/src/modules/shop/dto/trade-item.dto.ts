import { IsInt, IsString, Max, Min, MinLength } from 'class-validator';

export class TradeItemDto {
  @IsString()
  @MinLength(1)
  itemId: string;

  @IsInt()
  @Min(1, { message: 'Số lượng phải ít nhất là 1.' })
  @Max(999, { message: 'Số lượng tối đa mỗi lần giao dịch là 999.' })
  quantity: number;
}
