// Generates PWA PNG icons (192/512, any + maskable) with a blue->cyan gradient and "LP" mark.
// Usage: node scripts/gen-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons')
mkdirSync(root, { recursive: true })

// ---------- PNG encoder ----------
const crcTable = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function encodePng(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ---------- icon drawing ----------
const C1 = [79, 140, 255]   // #4f8cff
const C2 = [34, 211, 238]   // #22d3ee

function lerp(a, b, t) { return Math.round(a + (b - a) * t) }

// 5x7 bitmap font: L and P
const FONT = {
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
}

function render(size, maskable) {
  const px = Buffer.alloc(size * size * 4)
  const radius = maskable ? 0 : size * 0.22
  // safe zone for maskable: keep art within central 80%
  const pad = maskable ? size * 0.1 : 0

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      // rounded corners (any) — transparent outside
      if (radius > 0) {
        const cx = Math.min(x, size - 1 - x)
        const cy = Math.min(y, size - 1 - y)
        if (cx < radius && cy < radius) {
          const dx = radius - cx
          const dy = radius - cy
          if (dx * dx + dy * dy > radius * radius) {
            px[i + 3] = 0
            continue
          }
        }
      }
      const t = (x + y) / (2 * (size - 1))
      px[i] = lerp(C1[0], C2[0], t)
      px[i + 1] = lerp(C1[1], C2[1], t)
      px[i + 2] = lerp(C1[2], C2[2], t)
      px[i + 3] = 255
    }
  }

  // draw "LP"
  const glyphs = ['L', 'P']
  const cols = glyphs.reduce((n, g) => n + FONT[g][0].length, 0) + (glyphs.length - 1) // 1px gap
  const scale = Math.floor((size * 0.52) / cols)
  const gw = FONT.L[0].length * scale
  const gh = 7 * scale
  const totalW = cols * scale - scale // last glyph has no trailing gap col
  let ox = Math.round((size - totalW) / 2)
  const oy = Math.round((size - gh) / 2)

  const setPx = (x, y, r, g, b, a) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a
  }

  for (const ch of glyphs) {
    const rows = FONT[ch]
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (rows[gy][gx] !== '1') continue
        for (let sy = 0; sy < scale; sy++)
          for (let sx = 0; sx < scale; sx++)
            setPx(ox + gx * scale + sx, oy + gy * scale + sy, 255, 255, 255, 255)
      }
    }
    ox += (5 + 1) * scale
  }

  void pad
  return px
}

for (const size of [192, 512]) {
  for (const maskable of [false, true]) {
    const name = `icon-${size}${maskable ? '-maskable' : ''}.png`
    writeFileSync(join(root, name), encodePng(size, render(size, maskable)))
    console.log('wrote', name)
  }
}
