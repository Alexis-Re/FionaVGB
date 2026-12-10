import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { Permissions } from '../auth/auth.decorators'
import { Permission } from '../auth/permissions'
import { CreateSupplierDto } from './dto/create-supplier.dto'
import { UpdateSupplierDto } from './dto/update-supplier.dto'
import { SuppliersService } from './suppliers.service'

@Controller('suppliers')
@Permissions(Permission.SUPPLIERS_READ)
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Get()
  findAll(@Query('search') search?: string) {
    return this.suppliersService.findAll(search)
  }

  @Post()
  @Permissions(Permission.SUPPLIERS_WRITE)
  create(@Body() dto: CreateSupplierDto) {
    return this.suppliersService.create(dto)
  }

  @Patch(':id')
  @Permissions(Permission.SUPPLIERS_WRITE)
  update(@Param('id') id: string, @Body() dto: UpdateSupplierDto) {
    return this.suppliersService.update(id, dto)
  }

  @Delete(':id')
  @Permissions(Permission.SUPPLIERS_WRITE)
  archive(@Param('id') id: string) {
    return this.suppliersService.archive(id)
  }
}
