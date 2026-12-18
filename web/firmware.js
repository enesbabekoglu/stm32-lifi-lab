import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Resolve statements against exactly the C text we ship. A removed or ambiguous
// statement should fail the build rather than silently point at unrelated code.
const statements = {
  'tx/main.c': {
    wait: 'int c = uart_get()', input: 'line[len] = (uint8_t)c', erase: '--len;',
    submit: 'submit(line, len)', start: 'TIM2->CR1 = TIM_CR1_CEN',
    write: 'GPIOB->BSRR = next_bsrr', prepare: 'next_bsrr = i == chips',
    finish: 'busy = 0;', repeat: 'repeat ^= 1', help: 'Metin + Enter (1-64',
    speed: 'matches(line, "/hiz")', gap: 'while (busy ||',
  },
  'common/uart.c': { receive: 'uint8_t ch = USART2->RDR' },
  'common/manchester_tx.c': { frame: 'frame[n++] = payload[i]', checksum: 'uint16_t crc = crc16(' },
  'rx/main.c': {
    half: 'process(0);', full: 'process(HALF);', push: 'mrx_push(&decoder, x)',
    sample: 'unsigned x = samples[i]', ready: 'unsigned ready = decoder.ready',
    print: 'uart_put(decoder.payload[i])', error: 'uart_hex16(decoder.received)', stats: 'unsigned span = peak',
  },
  'common/manchester_rx.c': {
    threshold: 'int mid = (hi + lo)', quiet: 'if (span < MRX_MIN_SPAN',
    bit: 'rx->shift = (uint16_t)', sync: 'rx->stage = LENGTH', length: 'rx->len = byte',
    data: 'rx->payload[rx->pos++]', high: 'rx->received = (uint16_t)', crc: 'rx->ready = rx->expected',
  },
}

export function firmwareSource() {
  const root = fileURLToPath(new URL('../firmware/', import.meta.url))
  const id = 'virtual:firmware-source'
  return {
    name: 'firmware-source',
    resolveId: (source) => source === id ? '\0' + id : undefined,
    load(resolved) {
      if (resolved !== '\0' + id) return
      const files = {}, locations = {}
      const common = readdirSync(root + 'common').filter(f => /\.[ch]$/.test(f))
      for (const path of ['tx/main.c', 'rx/main.c', ...common.map(f => 'common/' + f)]) {
        this.addWatchFile(root + path)
        const code = files[path] = readFileSync(root + path, 'utf8')
        const lines = code.split('\n')
        for (const [key, token] of Object.entries(statements[path] || {})) {
          const matches = lines.flatMap((line, index) => line.includes(token) ? [index + 1] : [])
          if (matches.length !== 1) this.error(path + ' içinde benzersiz satır bulunamadı: ' + token)
          locations[key] = { path, line: matches[0] }
        }
      }
      return 'export const files = ' + JSON.stringify(files) + ', locations = ' + JSON.stringify(locations)
    },
  }
}
