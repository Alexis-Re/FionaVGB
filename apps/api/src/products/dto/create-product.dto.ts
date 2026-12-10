import { Type } from 'class-transformer'
import { IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string

  @IsString()
  @IsNotEmpty()
  categoryId!: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  internalCode?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  barcode?: string

  @IsOptional()
  @IsString()
  @MaxLength(30)
  unit?: string

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999)
  salePrice?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(999999999)
  idealStock?: number
}
