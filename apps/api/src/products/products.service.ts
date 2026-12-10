import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CreateProductDto } from './dto/create-product.dto'
import { UpdateProductDto } from './dto/update-product.dto'

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(filters: { search?: string; categoryId?: string }) {
    const search = filters.search?.trim()
    return this.prisma.product.findMany({
      where: {
        active: true,
        ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(search ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { internalCode: { contains: search, mode: 'insensitive' } },
            { barcode: { contains: search, mode: 'insensitive' } },
          ],
        } : {}),
      },
      include: { category: true },
      orderBy: { name: 'asc' },
    })
  }

  async create(dto: CreateProductDto) {
    try {
      const salePrice = dto.salePrice === undefined ? null : new Prisma.Decimal(dto.salePrice)
      return await this.prisma.$transaction(async (transaction) => {
        const product = await transaction.product.create({
          data: {
            name: dto.name.trim(),
            categoryId: dto.categoryId,
            internalCode: dto.internalCode?.trim() || null,
            barcode: dto.barcode?.trim() || null,
            unit: dto.unit?.trim() || 'unidad',
            salePrice,
            idealStock: dto.idealStock === undefined ? null : new Prisma.Decimal(dto.idealStock),
          },
          include: { category: true },
        })

        if (salePrice !== null) {
          await transaction.salePriceHistory.create({
            data: {
              productId: product.id,
              previousPrice: null,
              newPrice: salePrice,
              reason: 'Precio inicial del producto',
            },
          })
        }

        return product
      })
    } catch (error) {
      this.handlePrismaError(error)
    }
  }

  async update(id: string, dto: UpdateProductDto) {
    const data: Prisma.ProductUpdateInput = {}
    if (dto.name !== undefined) data.name = dto.name.trim()
    if (dto.categoryId !== undefined) data.category = { connect: { id: dto.categoryId } }
    if (dto.internalCode !== undefined) data.internalCode = dto.internalCode.trim() || null
    if (dto.barcode !== undefined) data.barcode = dto.barcode.trim() || null
    if (dto.unit !== undefined) data.unit = dto.unit.trim() || 'unidad'
    const newSalePrice = dto.salePrice === undefined ? undefined : new Prisma.Decimal(dto.salePrice)
    if (newSalePrice !== undefined) data.salePrice = newSalePrice
    if (dto.idealStock !== undefined) data.idealStock = new Prisma.Decimal(dto.idealStock)

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const current = await transaction.product.findUnique({
          where: { id },
          select: { salePrice: true },
        })
        if (!current) throw new NotFoundException('No encontramos el producto.')

        const updated = await transaction.product.update({
          where: { id },
          data,
          include: { category: true },
        })

        if (newSalePrice !== undefined && (current.salePrice === null || !current.salePrice.equals(newSalePrice))) {
          await transaction.salePriceHistory.create({
            data: {
              productId: id,
              previousPrice: current.salePrice,
              newPrice: newSalePrice,
              reason: 'Edición manual',
            },
          })
        }

        return updated
      })
    } catch (error) {
      this.handlePrismaError(error)
    }
  }

  async archive(id: string) {
    try {
      return await this.prisma.product.update({
        where: { id },
        data: { active: false },
        include: { category: true },
      })
    } catch (error) {
      this.handlePrismaError(error)
    }
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('Ese código interno o código de barras ya está registrado.')
      }
      if (error.code === 'P2003') {
        throw new NotFoundException('No encontramos el rubro seleccionado.')
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('No encontramos el producto.')
      }
    }
    throw error
  }
}
