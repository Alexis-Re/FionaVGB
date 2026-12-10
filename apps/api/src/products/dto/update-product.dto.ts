import { PartialType } from '@nestjs/mapped-types'
import { CreateProductDto } from './create-product.dto'

export class UpdateProductDto extends PartialType(CreateProductDto) {
  declare name?: string
  declare categoryId?: string
  declare internalCode?: string
  declare barcode?: string
  declare unit?: string
  declare salePrice?: number
  declare idealStock?: number
}
