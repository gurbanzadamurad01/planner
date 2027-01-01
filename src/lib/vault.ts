// Client-side vault encryption: PBKDF2 (SHA-256, 100k iterations) -> AES-GCM 256.
// The vault password is never stored; only the derived key lives in memory while unlocked.

const ITERATIONS = 100_000
const te = new TextEncoder()
const td = new TextDecoder()

function b64encode(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function b64decode(s: string): Uint8Array {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function deriveKey(vaultPassword: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', te.encode(vaultPassword), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export interface EncryptedSecret {
  encrypted_password: string
  iv: string
  salt: string
}

export async function encryptSecret(plain: string, vaultPassword: string): Promise<EncryptedSecret> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(vaultPassword, salt)
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, te.encode(plain))
  return {
    encrypted_password: b64encode(ct),
    iv: b64encode(iv),
    salt: b64encode(salt),
  }
}

export async function decryptSecret(
  row: { encrypted_password: string; iv: string; salt: string },
  vaultPassword: string,
): Promise<string> {
  const key = await deriveKey(vaultPassword, b64decode(row.salt))
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64decode(row.iv) as BufferSource },
    key,
    b64decode(row.encrypted_password) as BufferSource,
  )
  return td.decode(pt)
}
