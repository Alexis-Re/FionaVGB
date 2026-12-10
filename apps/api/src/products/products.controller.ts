import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { Permissions } from '../auth/auth.decorators'
import { Permission } from '../auth/permissions'
import { CreateProductDto } from './dto/create-product.dto'
import { UpdateProductDto } from './dto/update-product.dto'
import { ProductsService } from './products.service'

@Controller('products')
@Permissions(Permission.PRODUCTS_READ)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.productsService.findAll({ search, categoryId })
  }

  @Post()
  @Permissions(Permission.PRODUCTS_WRITE)
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto)
  }

  @Patch(':id')
  @Permissions(Permission.PRODUCTS_WRITE)
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto)
  }

  @Delete(':id')
  @Permissions(Permission.PRODUCTS_WRITE)
  archive(@Param('id') id: string) {
    return this.productsService.archive(id)
  }
}
