// Unique ID generation + hashing helpers.

const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no 0/O/1/I/L confusion... keep L out? L is fine; removed I, O, 0, 1

export function generateUniqueId(): string {
  const group = () =>
    Array.from({ length: 4 }, () => CHARS[crypto.getRandomValues(new Uint8Array(1))[0] % CHARS.length]).join('')
  return `LTP-${group()}-${group()}`
}

export async function sha256hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
