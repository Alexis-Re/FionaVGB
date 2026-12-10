import { Body, Controller, Get, Patch } from '@nestjs/common'
import { Permissions } from '../auth/auth.decorators'
import { Permission } from '../auth/permissions'
import { UpdateBusinessProfileDto } from './dto/update-business-profile.dto'
import { BusinessProfileService } from './business-profile.service'

@Controller('business-profile')
export class BusinessProfileController {
  constructor(private readonly businessProfileService: BusinessProfileService) {}

  @Get()
  @Permissions(Permission.BUSINESS_READ)
  find() {
    return this.businessProfileService.find()
  }

  @Patch()
  @Permissions(Permission.BUSINESS_WRITE)
  update(@Body() dto: UpdateBusinessProfileDto) {
    return this.businessProfileService.update(dto)
  }
}
