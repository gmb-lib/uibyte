// @vitest-environment node
// Checks files on disk, so it runs in node.
import { readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { brotliDecompressSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { referenceType } from './tokens'

const path = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url))
const read = (relative: string): string => readFileSync(path(relative), 'utf8')

const stylesheet = read('./fonts.css')

// The tables a woff2 directory names by number, as far as the ones read here need.
const tableTags = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca',
  'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea',
  'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL',
  'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
]

/** The uncompressed tables of a woff2 file, by tag. */
function tables(file: string): Map<string, Buffer> {
  const bytes = readFileSync(path(`./fonts/${file}`))
  expect(bytes.toString('latin1', 0, 4)).toBe('wOF2')
  const count = bytes.readUInt16BE(12)
  const compressed = bytes.readUInt32BE(20)
  let at = 48
  const number = (): number => {
    let value = 0
    for (;;) {
      const byte = bytes[at++]
      value = value * 128 + (byte & 0x7f)
      if (!(byte & 0x80)) return value
    }
  }
  const directory: { tag: string; length: number }[] = []
  for (let i = 0; i < count; i++) {
    const flags = bytes[at++]
    let tag = tableTags[flags & 63] ?? `#${flags & 63}`
    if ((flags & 63) === 63) {
      tag = bytes.toString('latin1', at, at + 4)
      at += 4
    }
    let length = number()
    const transform = flags >> 6
    // A transformed table says its stored length too. For the outlines "0" is the transform.
    if (tag === 'glyf' || tag === 'loca' ? transform !== 3 : transform !== 0) length = number()
    directory.push({ tag, length })
  }
  const data = brotliDecompressSync(bytes.subarray(at, at + compressed))
  let offset = 0
  return new Map(directory.map(({ tag, length }) => [tag, data.subarray(offset, (offset += length))]))
}

/** The characters a font file has a glyph for. */
function characters(file: string): Set<number> {
  const cmap = tables(file).get('cmap')!
  const out = new Set<number>()
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const start = cmap.readUInt32BE(8 + i * 8)
    const format = cmap.readUInt16BE(start)
    if (format === 4) {
      const segments = cmap.readUInt16BE(start + 6) / 2
      const ends = start + 14
      const starts = ends + segments * 2 + 2
      const deltas = starts + segments * 2
      const offsets = deltas + segments * 2
      for (let s = 0; s < segments; s++) {
        const first = cmap.readUInt16BE(starts + s * 2)
        const last = cmap.readUInt16BE(ends + s * 2)
        const delta = cmap.readUInt16BE(deltas + s * 2)
        const offset = cmap.readUInt16BE(offsets + s * 2)
        for (let code = first; code <= last && code !== 0xffff; code++) {
          let glyph = (code + delta) & 0xffff
          if (offset) {
            glyph = cmap.readUInt16BE(offsets + s * 2 + offset + (code - first) * 2)
            if (glyph) glyph = (glyph + delta) & 0xffff
          }
          if (glyph) out.add(code)
        }
      }
    } else if (format === 12) {
      for (let g = 0; g < cmap.readUInt32BE(start + 12); g++) {
        const group = start + 16 + g * 12
        for (let code = cmap.readUInt32BE(group); code <= cmap.readUInt32BE(group + 4); code++) out.add(code)
      }
    }
  }
  return out
}

/** `U+100-130, U+132` as code points. */
function codePoints(ranges: string): number[] {
  return ranges.split(',').flatMap((part) => {
    const [first, last = first] = part.trim().replace(/^U\+/i, '').split('-')
    const out: number[] = []
    for (let code = parseInt(first, 16); code <= parseInt(last, 16); code++) out.push(code)
    return out
  })
}

const range = (first: number, last: number): number[] =>
  Array.from({ length: last - first + 1 }, (_, i) => first + i)

const spelled = (codes: number[]): string[] =>
  codes.map((c) => `U+${c.toString(16).toUpperCase().padStart(4, '0')} ${String.fromCodePoint(c)}`)

/** Every `@font-face` of the stylesheet. */
const declared = [...stylesheet.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
  const value = (name: string): string | undefined =>
    new RegExp(`(?:^|\\s)${name}:\\s*([^;]+);`).exec(body)?.[1].trim()
  return {
    family: value('font-family')!.replace(/"/g, ''),
    weight: value('font-weight')!,
    ranges: value('unicode-range'),
    file: /url\("\.\/fonts\/([^"]+)"\)/.exec(body)![1],
  }
})

// What both faces must draw: printable ASCII and Latin-1, the whole of Latin Extended-A, the
// comma-below letters, and the punctuation text is set with.
const required = [
  ...range(0x20, 0x7e),
  ...range(0xa0, 0xff),
  ...range(0x100, 0x17f),
  ...range(0x218, 0x21b),
  ...codePoints(
    'U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+2215',
  ),
]

const faces = [
  {
    family: 'Hanken Grotesk',
    licence: 'HankenGrotesk-OFL.txt',
    // The long s: the typeface itself has no glyph for it.
    undrawn: [0x17f],
    also: [] as number[],
  },
  {
    family: 'JetBrains Mono',
    licence: 'JetBrainsMono-OFL.txt',
    // The IJ ligatures: the typeface itself has no glyph for them.
    undrawn: [0x132, 0x133],
    also: codePoints('U+2032-2033, U+2191, U+2193'),
  },
]

const alphabets = {
  Latvian: 'āčēģīķļņšūžĀČĒĢĪĶĻŅŠŪŽ',
  Lithuanian: 'ąčęėįšųūžĄČĘĖĮŠŲŪŽ',
  Estonian: 'äõöüšžÄÕÖÜŠŽ',
  Polish: 'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ',
  Romanian: 'ăâîșțĂÂÎȘȚ',
}

/** What the family's declarations can draw: each file's characters, within the range declared for it. */
function drawn(family: string): Set<number> {
  const out = new Set<number>()
  for (const face of declared.filter((f) => f.family === family)) {
    const held = characters(face.file)
    for (const code of face.ranges ? codePoints(face.ranges) : held) if (held.has(code)) out.add(code)
  }
  return out
}

describe('the bundled typefaces', () => {
  it.each(faces)('$family is declared and its files ship', ({ family }) => {
    const own = declared.filter((f) => f.family === family)
    expect(own.length).toBeGreaterThan(0)
    for (const { file } of own) expect(statSync(path(`./fonts/${file}`)).size).toBeGreaterThan(1024)
  })

  describe.each(faces)('$family', ({ family, undrawn, also }) => {
    it.each(Object.entries(alphabets))('draws every %s letter', (_, letters) => {
      const have = drawn(family)
      expect([...letters].filter((l) => !have.has(l.codePointAt(0)!))).toEqual([])
    })

    it('draws the whole of the set it promises', () => {
      const have = drawn(family)
      const missing = [...required, ...also].filter((c) => !have.has(c) && !undrawn.includes(c))
      expect(spelled(missing)).toEqual([])
    })

    // A browser fetches a file only for a character inside its declared range, so a range that
    // promises what the file lacks sends that character to another typeface.
    it('declares for each file only characters it holds, and none twice', () => {
      const own = declared.filter((f) => f.family === family)
      const seen = new Set<number>()
      for (const { file, ranges } of own) {
        expect(ranges, file).toBeDefined()
        const held = characters(file)
        const codes = codePoints(ranges!)
        expect(spelled(codes.filter((c) => !held.has(c))), file).toEqual([])
        expect(spelled(codes.filter((c) => seen.has(c))), file).toEqual([])
        codes.forEach((c) => seen.add(c))
      }
    })

    // Two files stand for one typeface only while a line mixing them cannot show it.
    it('has the same version, metrics and weight axis in every file', () => {
      const own = declared.filter((f) => f.family === family)
      const measures = own.map(({ file, weight }) => {
        const t = tables(file)
        const head = t.get('head')!
        const fvar = t.get('fvar')!
        const axis = fvar.readUInt16BE(4)
        const [min, max] = [fvar.readInt32BE(axis + 4) / 65536, fvar.readInt32BE(axis + 12) / 65536]
        expect(weight, file).toBe(`${min} ${max}`)
        return {
          revision: head.readUInt32BE(4),
          unitsPerEm: head.readUInt16BE(18),
          line: [...t.get('hhea')!.subarray(4, 10)],
          heights: [...t.get('OS/2')!.subarray(68, 90)],
          axis: fvar.toString('latin1', axis, axis + 4),
          min,
          max,
        }
      })
      for (const other of measures.slice(1)) expect(other).toEqual(measures[0])
    })
  })

  // Redistributing these fonts is only permitted with their licence alongside,
  // so a missing licence file is a licensing defect and fails the build.
  it.each(faces)('$family carries its licence', ({ licence }) => {
    const text = read(`./fonts/${licence}`)
    expect(text).toContain('SIL OPEN FONT LICENSE Version 1.1')
    expect(text).toMatch(/^Copyright \d{4}/)
  })

  it('names the same families the type roles ask for', () => {
    for (const { family } of faces) {
      expect(Object.values(referenceType).join(' ')).toContain(`"${family}"`)
    }
  })

  it('keeps the faces out of the token stylesheet', () => {
    // Importing the tokens must not drag the font files in with them — a host
    // already serving these should not ship a second copy.
    expect(read('./theme.css')).not.toContain('@font-face')
  })
})
