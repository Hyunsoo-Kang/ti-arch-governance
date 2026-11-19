export const CODE_HASHER = Symbol('CODE_HASHER')

export interface CodeHasher {
  generateCode(): string
  hashCode(code: string): Uint8Array
  matches(code: string, expected: Uint8Array): boolean
  generateChallenge(): string
  hashChallenge(challenge: string): Uint8Array
}
