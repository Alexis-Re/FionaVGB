import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { Prisma, UserRole } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { hashPassword } from './password'
import { CreateUserDto } from './dto/create-user.dto'
import { UpdateUserDto } from './dto/update-user.dto'

const userFields = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({
      select: userFields,
      orderBy: [{ isActive: 'desc' }, { displayName: 'asc' }],
    })
  }

  async create(dto: CreateUserDto) {
    const passwordHash = await hashPassword(dto.password)
    try {
      return await this.prisma.user.create({
        data: {
          email: dto.email.trim().toLocaleLowerCase('en-US'),
          displayName: dto.displayName.trim(),
          passwordHash,
          role: dto.role,
        },
        select: userFields,
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Ya existe una cuenta con ese correo.')
      }
      throw error
    }
  }

  async update(id: string, actorId: string, dto: UpdateUserDto) {
    if (dto.role === undefined && dto.isActive === undefined) {
      throw new ConflictException('Indicá un rol o estado para actualizar.')
    }
    if (id === actorId && (dto.role !== undefined || dto.isActive === false)) {
      throw new ConflictException('No podés cambiar tu propio rol ni desactivar tu cuenta.')
    }

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const target = await transaction.user.findUnique({ where: { id } })
        if (!target) throw new NotFoundException('No se encontró la cuenta.')

        const removesActiveOwner =
          target.role === UserRole.OWNER &&
          target.isActive &&
          (dto.role !== undefined && dto.role !== UserRole.OWNER || dto.isActive === false)

        if (removesActiveOwner) {
          const otherActiveOwners = await transaction.user.count({
            where: {
              role: UserRole.OWNER,
              isActive: true,
              id: { not: id },
            },
          })
          if (otherActiveOwners === 0) {
            throw new ConflictException('Debe quedar al menos una cuenta OWNER activa.')
          }
        }

        const updated = await transaction.user.update({
          where: { id },
          data: dto,
          select: userFields,
        })

        if (dto.isActive === false) {
          await transaction.session.deleteMany({ where: { userId: id } })
        }
        return updated
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('La cuenta cambió al mismo tiempo. Volvé a intentarlo.')
      }
      throw error
    }
  }
}
