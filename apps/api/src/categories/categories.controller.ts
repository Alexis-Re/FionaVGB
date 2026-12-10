import { Controller, Get } from '@nestjs/common'
import { Permissions } from '../auth/auth.decorators'
import { Permission } from '../auth/permissions'
import { CategoriesService } from './categories.service'

@Controller('categories')
@Permissions(Permission.CATEGORIES_READ)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  findAll() {
    return this.categoriesService.findAll()
  }
}
