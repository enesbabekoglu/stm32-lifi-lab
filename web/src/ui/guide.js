import original from '../../../KURULUM_REHBERI.md?raw'
import { marked } from 'marked'

import { documentNames, sides } from './names.js'

export const guide = documentNames(original)
const order = {
  tx: 'U1 W1 W2 W3 Q1 W5 R_BE R_B W4 D1 R_LED C1 C2',
  rx: 'U1 W9 W10 W12 W11 U2 W4 W3 C_dec D1 W1 W2 R_F C_F R_D2 C_mid R_D1 W5 W6 C_mid2 W7 C_HPF R_HPF R1 R2 R3 R_ADC C_ADC W8',
}
// RX 30 adds a light shield to D1, so it has no separate part in the netlist.
export const instructions = marked.lexer(guide)
  .filter((token) => token.type === 'table' && token.header[0].text === 'Adım')
  .flatMap((table, index) => table.rows.map(([n, what, where]) => ({
    side: index === 0 ? 'tx' : 'rx',
    n: n.text,
    what: marked.parseInline(what.text),
    where: marked.parseInline(where.text),
  })))
const uploadStart = guide.indexOf('## Yazılımı yükleme')
export const followUp = marked.parse(guide.slice(guide.indexOf('## Yerleşim'), uploadStart))
// The printable guide, document and interactive steps share one Markdown source.
// Keep animation IDs on the headings so rearranging steps preserves their meaning.
const upload = guide.slice(uploadStart, guide.indexOf('## Osiloskop'))
export const uploadGuide = marked.parse(upload.slice(upload.indexOf('### ')))
for (const [i, section] of upload.split(/^### /m).slice(1).entries()) {
  const [, what, id, body] = section.match(/^(.+?) <!-- (upload-[a-z]+) -->\r?\n([\s\S]*)$/)
  instructions.push({ id, side: 'upload', n: String(i + 1), what, where: marked.parse(body) })
}
export function ordered(boards) {
  return Object.entries(order).flatMap(([side, refs]) =>
    refs.split(' ').map((ref) => boards[side].find((p) => p.ref === ref)),
  )
}
export function checks(side) {
  const block = guide
    .split('**' + sides[side] + ' kontrolü')[1]
    ?.split('---')[0]
    .split('\n')
    .slice(1)
    .join('\n')
  return '<h3>USB öncesi kontrol</h3>' + marked.parse(block || '')
}
