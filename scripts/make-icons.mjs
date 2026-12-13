#!/usr/bin/env node
// Regenerate the installable app icons from one SVG source (design lint T3, conv-411):
// artwork ~66% centred on pure black for the regular icons, ~58% for the maskable one
// (inside the 80% safe-zone circle launchers crop to). Full-bleed black, no transparency:
// launchers paint a transparent surround light.
//
//   node scripts/make-icons.mjs            # writes icon-192/512, icon-maskable-512, apple-touch-icon
//   CHROME=/path/to/chrome node scripts/make-icons.mjs
//
// Renders with headless Chrome (already needed by the design lint), so no image deps.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BG = '#0a0a0b'
const INK = '#8b7ad8'

// The favicon mark (favicon.svg: sun on the horizon with a "?"), drawn in a 64-unit box,
// horizon line limited to the box so the artwork's width is exactly the scale.
const MARK = `<circle cx="32" cy="38" r="16" fill="${INK}"/><rect y="38" width="64" height="26" fill="${BG}"/>`
  + `<rect y="36" width="64" height="3" fill="${INK}"/>`
  + `<text x="32" y="36" font-family="Georgia,serif" font-size="13" font-weight="700" fill="${BG}" text-anchor="middle">?</text>`

// Mark's own vertical extent is y 22..39 (centre 30.5): shift it so it sits on the icon centre.
export function iconSvg(scale) {
  const t = 32 - 32 * scale
  const dy = (32 - 30.5) * scale
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">`
    + `<rect width="64" height="64" fill="${BG}"/>`
    + `<g transform="translate(${t.toFixed(3)} ${(t + dy).toFixed(3)}) scale(${scale})">${MARK}</g></svg>`
}

const OUT = [
  ['icon-512.png', 512, 0.66],
  ['icon-192.png', 192, 0.66],
  ['apple-touch-icon.png', 180, 0.66],
  ['icon-maskable-512.png', 512, 0.58],
]

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-icons-'))
  try {
    for (const [name, px, scale] of OUT) {
      const html = path.join(tmp, name + '.html')
      fs.writeFileSync(html, `<!doctype html><style>html,body{margin:0;width:${px}px;height:${px}px;background:${BG};overflow:hidden}svg{display:block}</style>${iconSvg(scale)}`)
      execFileSync(CHROME, ['--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
        `--window-size=${px},${px}`, `--screenshot=${path.join(ROOT, name)}`, 'file://' + html], { stdio: 'ignore' })
      console.log('wrote', name, `${px}px`, `art ${Math.round(scale * 100)}%`)
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
}
