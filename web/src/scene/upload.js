import { messageLines } from '../models/laptop/index.js'

export const serialPorts = { tx: 'COM4', rx: 'COM5' }
export const greeting = 'Merhaba Li-Fi'

// Absolute step time also handles rewinding and skipping steps, without
// leaving pending timers that could overwrite the live terminals later.
export function uploadFrame(id, side, ms, laptop, received) {
  const port = serialPorts[side]
  const drive = { drive: true }
  if (id === 'upload-connect') {
    const gap = 13 * (1 - Math.min(1, Math.max(0, (ms - 600) / 750)))
    return { gap, screen: gap ? {} : { usb: 'connect', drive: ms >= 2300 } }
  }
  if (id === 'upload-tx' || id === 'upload-rx') {
    if (id !== 'upload-' + side) return { screen: drive }
    const files = { ...drive, downloads: true, file: side + '.bin' }
    if (ms < 1400) return { screen: files }
    if (ms < 3200) return { screen: { ...files, drag: Math.min(1, (ms - 1400) / 1550) } }
    if (ms < 6000)
      return {
        screen: { ...files, copy: Math.min(1, (ms - 3200) / 2650) },
        blink: Math.floor(ms / 250) % 2,
      }
    if (ms < 6950) return { screen: { downloads: true, usb: 'disconnect' } }
    return { screen: { ...drive, usb: 'reconnect' } }
  }
  if (id === 'upload-terminal')
    return {
      screen: ms < 2100 ? { device: true, port } : { terminal: { port, showBanner: false } },
    }
  const terminal = { port }
  let key
  if (id === 'upload-boot') terminal.showBanner = ms >= 850
  if (['upload-test', 'upload-help', 'upload-tools'].includes(id)) {
    const t = id === 'upload-test' ? ms : Infinity
    if (side === 'tx' && t < 3000) {
      const typing = laptop.typingAt(greeting, 0.7, 6.5, t / 1000)
      terminal.input = typing.shown
      key = typing.keyDown
    } else if (side === 'tx' || (t >= 3020 && received)) {
      terminal.lines = messageLines(side, greeting)
      if (side === 'tx' && t < 3150) key = 'Enter'
    }
  }
  return { screen: { terminal }, key }
}
