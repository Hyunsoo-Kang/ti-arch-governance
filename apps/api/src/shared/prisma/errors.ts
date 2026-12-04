import { Prisma } from '../../generated/prisma/client.js'

/** 유일 제약 위반(P2002): 확인 후 삽입 사이의 경합 */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}
