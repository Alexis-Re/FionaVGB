import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UpdateBusinessProfileDto } from './dto/update-business-profile.dto'

const PROFILE_ID = 'default'

@Injectable()
export class BusinessProfileService {
  constructor(private readonly prisma: PrismaService) {}

  find() {
    return this.prisma.businessProfile.upsert({
      where: { id: PROFILE_ID },
      update: {},
      create: {
        id: PROFILE_ID,
        name: 'Despensa Fiona',
        address: 'Julio Argentino Roca 1146',
        city: 'Villa General Belgrano',
        province: 'Córdoba',
      },
    })
  }

  update(dto: UpdateBusinessProfileDto) {
    const data = {
      name: dto.name.trim(),
      address: dto.address?.trim() || null,
      city: dto.city?.trim() || null,
      province: dto.province?.trim() || null,
      postalCode: dto.postalCode?.trim() || null,
      phone: dto.phone?.trim() || null,
    }

    return this.prisma.businessProfile.upsert({
      where: { id: PROFILE_ID },
      update: data,
      create: {
        id: PROFILE_ID,
        ...data,
      },
    })
  }
}
