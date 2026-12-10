import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateSupplierDto } from './dto/create-supplier.dto'
import { UpdateSupplierDto } from './dto/update-supplier.dto'

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(search?: string) {
    const needle = search?.trim()
    return this.prisma.supplier.findMany({
      where: {
        active: true,
        ...(needle ? {
          OR: [
            { name: { contains: needle, mode: 'insensitive' } },
            { contactName: { contains: needle, mode: 'insensitive' } },
            { phone: { contains: needle } },
          ],
        } : {}),
      },
      orderBy: { name: 'asc' },
    })
  }

  async create(dto: CreateSupplierDto) {
    try {
      return await this.prisma.supplier.create({
        data: {
          name: dto.name.trim(),
          contactName: dto.contactName?.trim() || null,
          phone: dto.phone?.trim() || null,
          email: dto.email?.trim().toLowerCase() || null,
          notes: dto.notes?.trim() || null,
        },
      })
    } catch (error) {
      this.handlePrismaError(error)
    }
  }

  async update(id: string, dto: UpdateSupplierDto) {
    const data: Prisma.SupplierUpdateInput = {}
    if (dto.name !== undefined) data.name = dto.name.trim()
    if (dto.contactName !== undefined) data.contactName = dto.contactName.trim() || null
    if (dto.phone !== undefined) data.phone = dto.phone.trim() || null
    if (dto.email !== undefined) data.email = dto.email.trim().toLowerCase() || null
    if (dto.notes !== undefined) data.notes = dto.notes.trim() || null

    try {
      return await this.prisma.supplier.update({ where: { id }, data })
    } catch (error) {
      this.handlePrismaError(error)
    }
  }

  async archive(id: string) {
    try {
      return await this.prisma.supplier.update({
        where: { id },
        data: { active: false },
      })
    } catch (error) {
      this.handlePrismaError(error)
    }
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('Ya existe un proveedor con ese nombre.')
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('No encontramos el proveedor.')
      }
    }
    throw error
  }
}
