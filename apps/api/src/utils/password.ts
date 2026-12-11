import * as argon from 'argon2'

const options = { type: argon.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }
export const hashPassword = (password: string) => argon.hash(password, options)
