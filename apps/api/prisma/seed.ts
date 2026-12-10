import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const categories = [
  { name: 'Fiambrería', slug: 'fiambreria', sortOrder: 1 },
  { name: 'Despensa', slug: 'despensa', sortOrder: 2 },
  { name: 'Limpieza', slug: 'limpieza', sortOrder: 3 },
  { name: 'Cigarrillos', slug: 'cigarrillos', sortOrder: 4 },
  { name: 'Hielo', slug: 'hielo', sortOrder: 5 },
  { name: 'Carbón', slug: 'carbon', sortOrder: 6 },
  { name: 'Higiene personal', slug: 'higiene-personal', sortOrder: 7 },
  { name: 'Bebidas', slug: 'bebidas', sortOrder: 8 },
]

async function main() {
  await prisma.businessProfile.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      name: 'Despensa Fiona',
      address: 'Julio Argentino Roca 1146',
      city: 'Villa General Belgrano',
      province: 'Córdoba',
    },
  })

  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, sortOrder: category.sortOrder },
      create: category,
    })
  }
  console.log(`Rubros iniciales listos: ${categories.length}`)
}

main()
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => prisma.$disconnect())
