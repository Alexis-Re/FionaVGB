import { PartialType } from '@nestjs/mapped-types'
import { CreateSupplierDto } from './create-supplier.dto'

export class UpdateSupplierDto extends PartialType(CreateSupplierDto) {
  declare name?: string
  declare contactName?: string
  declare phone?: string
  declare email?: string
  declare notes?: string
}
