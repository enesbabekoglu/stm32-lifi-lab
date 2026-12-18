export const bitrate = 10000,
  sampleRate = 160000,
  chipSamples = 8
export function crc16(bytes) {
  let crc = 0xffff
  for (const byte of bytes) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff
  }
  return crc
}
export function encode(message) {
  const payload = typeof message === 'string' ? new TextEncoder().encode(message) : message
  if (!payload.length || payload.length > 64) throw new RangeError('Mesaj 1–64 bayt olmalı.')
  const body = [payload.length, ...payload]
  const crc = crc16(body)
  const frame = Uint8Array.of(0xaa, 0xaa, 0xaa, 0xaa, 0x2d, 0xd4, ...body, crc >> 8, crc & 255)
  const chips = new Uint8Array(frame.length * 16)
  let i = 0
  for (const byte of frame)
    for (let n = 7; n >= 0; n--) {
      const bit = (byte >> n) & 1
      chips[i++] = 1 - bit
      chips[i++] = bit
    }
  return { frame, chips, payload, crc, duration: (chips.length * 500) / bitrate }
}
