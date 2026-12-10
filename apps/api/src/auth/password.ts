import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const KEY_LENGTH = 64
const COST = 32_768
const BLOCK_SIZE = 8
const PARALLELIZATION = 1
const MAX_MEMORY = 64 * 1024 * 1024

function deriveKey(password: string, salt: Buffer, cost = COST) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password.normalize('NFKC'),
      salt,
      KEY_LENGTH,
      { N: cost, r: BLOCK_SIZE, p: PARALLELIZATION, maxmem: MAX_MEMORY },
      (error, key) => error ? reject(error) : resolve(key as Buffer),
    )
  })
}

export function validatePassword(password: string) {
  if (password.length < 12 || password.length > 128) {
    throw new Error('La contraseña debe tener entre 12 y 128 caracteres.')
  }
}

export async function hashPassword(password: string) {
  validatePassword(password)
  const salt = randomBytes(16)
  const key = await deriveKey(password, salt)
  return `scrypt$${COST}$${BLOCK_SIZE}$${PARALLELIZATION}$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifyPassword(password: string, storedHash: string) {
  const [algorithm, costText, blockSizeText, parallelizationText, saltText, keyText] = storedHash.split('$')
  const cost = Number(costText)
  const blockSize = Number(blockSizeText)
  const parallelization = Number(parallelizationText)

  if (
    algorithm !== 'scrypt' ||
    cost !== COST ||
    blockSize !== BLOCK_SIZE ||
    parallelization !== PARALLELIZATION ||
    !/^[a-f0-9]{32}$/i.test(saltText || '') ||
    !/^[a-f0-9]{128}$/i.test(keyText || '')
  ) {
    return false
  }

  const expected = Buffer.from(keyText, 'hex')
  const actual = await deriveKey(password, Buffer.from(saltText, 'hex'), cost)
  return timingSafeEqual(actual, expected)
}
