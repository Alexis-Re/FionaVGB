import 'dotenv/config'
import { Prisma, PrismaClient, UserRole } from '@prisma/client'
import { hashPassword } from '../src/auth/password'

const prisma = new PrismaClient()

async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLocaleLowerCase('en-US') || ''
  const displayName = process.env.OWNER_NAME?.trim() || ''
  const password = process.env.OWNER_PASSWORD || ''

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error('Definí OWNER_EMAIL con una dirección de correo válida.')
  }
  if (displayName.length < 2 || displayName.length > 120) {
    throw new Error('Definí OWNER_NAME (entre 2 y 120 caracteres).')
  }

  let passwordHash: string
  try {
    passwordHash = await hashPassword(password)
  } catch {
    throw new Error('OWNER_PASSWORD debe tener entre 12 y 128 caracteres.')
  }

  const owner = await prisma.$transaction(async (transaction) => {
    const existingUsers = await transaction.user.count()
    if (existingUsers > 0) {
      throw new Error('Ya hay cuentas. Este comando solo crea el primer OWNER y no modifica cuentas existentes.')
    }

    return transaction.user.create({
      data: {
        email,
        displayName,
        passwordHash,
        role: UserRole.OWNER,
      },
      select: { id: true, email: true, displayName: true, role: true },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  console.log(`Cuenta OWNER creada para ${owner.email}. La contraseña no se muestra.`)
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'No se pudo crear la cuenta OWNER.')
    process.exitCode = 1
  })
  .finally(async () => prisma.$disconnect())
