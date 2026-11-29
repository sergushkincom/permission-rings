import { outside, people, type ContextKey, type RingKey } from './panel-data'
import { LOCKED, initialPolicies, type Policies } from './rings'

/** Query param that carries one arrangement. Short and URL-safe. */
export const SHARE_PARAM = 'r'

const CONTEXTS: ContextKey[] = ['normal', 'release', 'sprint']
const RINGS: RingKey[] = ['any', 'hours', 'ask', 'none']
const IDS = [...people.map((person) => person.id), ...outside.map((party) => party.id)]

// 2 bits of context, then 2 bits per ring for every person and outside party
// in every context. 2 + 17 × 3 × 2 = 104 bits = 13 bytes = 18 base64url chars.
const BYTE_LENGTH = 13
const TOKEN_LENGTH = 18

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

const PERSON_IDS = new Set(people.map((person) => person.id))
const OUTSIDE_IDS = new Set(outside.map((party) => party.id))

export type SharedArrangement = { context: ContextKey; policies: Policies }

function writeBits(bytes: Uint8Array, start: number, width: number, value: number) {
  for (let i = 0; i < width; i++) {
    const bit = start + i
    if ((value >> (width - 1 - i)) & 1) bytes[bit >> 3] |= 1 << (7 - (bit & 7))
  }
}

function readBits(bytes: Uint8Array, start: number, width: number) {
  let value = 0
  for (let i = 0; i < width; i++) {
    const bit = start + i
    value = (value << 1) | ((bytes[bit >> 3] >> (7 - (bit & 7))) & 1)
  }
  return value
}

function toToken(bytes: Uint8Array) {
  let out = ''
  let acc = 0
  let bits = 0
  for (const byte of bytes) {
    acc = (acc << 8) | byte
    bits += 8
    while (bits >= 6) {
      bits -= 6
      out += ALPHABET[(acc >> bits) & 63]
    }
  }
  if (bits > 0) out += ALPHABET[(acc << (6 - bits)) & 63]
  return out
}

function fromToken(token: string) {
  if (token.length !== TOKEN_LENGTH) return null
  const bytes = new Uint8Array(BYTE_LENGTH)
  let acc = 0
  let bits = 0
  let index = 0
  for (const char of token) {
    const value = ALPHABET.indexOf(char)
    if (value < 0) return null
    acc = (acc << 6) | value
    bits += 6
    while (bits >= 8 && index < BYTE_LENGTH) {
      bits -= 8
      bytes[index++] = (acc >> bits) & 255
    }
  }
  if (index !== BYTE_LENGTH) return null
  // The last character carries 2 data bits and 4 padding bits, which must be 0.
  if ((acc & ((1 << bits) - 1)) !== 0) return null
  return bytes
}

function ringAllowed(id: string, ring: RingKey) {
  if (PERSON_IDS.has(id)) return ring === 'any' || ring === 'hours' || ring === 'ask'
  if (OUTSIDE_IDS.has(id)) return ring === 'ask' || ring === 'none'
  return false
}

/** Pack the open context and every ring. Returns null when a ring value is not a known ring. */
export function encodeShare(context: ContextKey, policies: Policies) {
  const ctx = CONTEXTS.indexOf(context)
  if (ctx < 0) return null
  const bytes = new Uint8Array(BYTE_LENGTH)
  let bit = 0
  writeBits(bytes, bit, 2, ctx)
  bit += 2
  for (const id of IDS) {
    const policy = policies[id]
    if (!policy) return null
    for (const key of CONTEXTS) {
      const ring = RINGS.indexOf(policy[key])
      if (ring < 0) return null
      writeBits(bytes, bit, 2, ring)
      bit += 2
    }
  }
  return toToken(bytes)
}

/**
 * Read an arrangement back. Returns null for anything we should ignore:
 * a bad token, a ring that person cannot sit on, or a locked person moved
 * off the ring they set for themselves.
 */
export function decodeShare(value: string | null | undefined): SharedArrangement | null {
  if (!value) return null
  const bytes = fromToken(value)
  if (!bytes) return null

  const ctx = readBits(bytes, 0, 2)
  const context = CONTEXTS[ctx]
  if (!context) return null

  const seeded = initialPolicies()
  const policies = initialPolicies()
  let bit = 2
  for (const id of IDS) {
    for (const key of CONTEXTS) {
      const ring = RINGS[readBits(bytes, bit, 2)]
      bit += 2
      if (!ring || !ringAllowed(id, ring)) return null
      if (LOCKED.has(id) && ring !== seeded[id][key]) return null
      policies[id] = { ...policies[id], [key]: ring }
    }
  }
  return { context, policies }
}

/** Token to put in the URL, or null when the screen is still the built-in arrangement. */
export function shareParam(context: ContextKey, policies: Policies) {
  const token = encodeShare(context, policies)
  const seeded = encodeShare('normal', initialPolicies())
  if (!token || token === seeded) return null
  return token
}
