import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common'
import { AuthenticatedRequest } from './auth.types'
import { Permissions } from './auth.decorators'
import { Permission } from './permissions'
import { CreateUserDto } from './dto/create-user.dto'
import { UpdateUserDto } from './dto/update-user.dto'
import { UsersService } from './users.service'

@Controller('users')
@Permissions(Permission.USERS_READ)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll() {
    return this.usersService.findAll()
  }

  @Permissions(Permission.USERS_WRITE)
  @Post()
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto)
  }

  @Permissions(Permission.USERS_WRITE)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.usersService.update(id, request.user!.id, dto)
  }
}
