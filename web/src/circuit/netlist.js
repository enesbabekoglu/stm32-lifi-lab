import { holeName, netName, partName, pinName } from '../ui/names.js'
import { grid } from './components.js'
import { tx, txStrips } from './tx.js'
import { rx, rxStrips } from './rx.js'

export function layout() {
  return structuredClone({ tx, rx })
}
const strip = (h) => grid.get(h)?.strip ?? h
export function checkBoard(side, parts) {
  const specs = side === 'tx' ? tx : rx
  const byRef = Object.fromEntries(parts.map((p) => [p.ref, p]))
  const parent = new Map(),
    used = new Map(),
    issues = [],
    errors = new Set()
  const describe = (ref) => partName(byRef[ref], side)
  function root(n) {
    if (!parent.has(n)) return n
    const r = root(parent.get(n))
    parent.set(n, r)
    return r
  }
  function join(a, b) {
    if (root(a) !== root(b)) parent.set(root(a), root(b))
  }
  function report(kind, detail, ...refs) {
    issues.push({ side, kind, detail, refs })
    refs.forEach((r) => errors.add(r))
  }
  function pin(ref, i = 0) {
    const p = byRef[ref]
    if (p?.installed) return root(strip(p.holes[i]))
  }
  const connected = (a, i, b, j) => pin(a, i) != null && pin(a, i) === pin(b, j)
  for (const p of parts) {
    if (!p.installed) continue
    for (const h of p.holes) {
      if (!grid.has(h)) report('Geçersiz delik', holeName(h), p.ref)
      if (used.has(h)) report('Çakışma', holeName(h) + ' · ' + describe(used.get(h)) + ' / ' + describe(p.ref), used.get(h), p.ref)
      used.set(h, p.ref)
    }
    if (p.type === 'wire') join(...p.holes.map(strip))
    if (p.type === 'nucleo')
      for (const [a, b] of [
        [3, 16],
        [2, 17],
        [6, 22],
        [7, 21],
      ])
        join(...[a, b].map((i) => strip(p.holes[i])))
  }
  // The independent strip table also checks unused rails and non-occupied holes.
  const expected = new Map(),
    labels = new Map()
  const groups = side === 'tx' ? txStrips : rxStrips
  for (const [name, locations] of Object.entries(groups)) {
    for (const h of locations.split(' ')) expected.set(strip(h), name)
  }
  const named = new Map()
  for (const [s, name] of expected) {
    const r = root(s)
    if (!named.has(r)) named.set(r, new Set())
    named.get(r).add(name)
  }
  const shorts = new Set()
  for (const p of specs.filter((p) => ['nucleo', 'dip8'].includes(p.type))) {
    if (!byRef[p.ref]?.installed) continue
    p.nets.forEach((name, i) => {
      const n = pin(p.ref, i)
      if (labels.has(n) && labels.get(n) !== name) shorts.add(n)
      else labels.set(n, name)
    })
  }
  for (const [n, names] of named) {
    if (names.size > 1 || (labels.has(n) && !names.has(labels.get(n)))) shorts.add(n)
    if (!labels.has(n)) labels.set(n, [...names].join(' / '))
  }
  for (const n of shorts) {
    const refs = parts
      .filter((p) => p.installed && p.holes.some((h) => root(strip(h)) === n))
      .map((p) => p.ref)
    const names = new Set(named.get(n))
    for (const p of specs.filter((p) => ['nucleo', 'dip8'].includes(p.type)))
      p.nets.forEach((name, i) => {
        if (pin(p.ref, i) === n) names.add(name)
      })
    labels.set(n, [...names].join(' / '))
    report('Kısa devre', netName(labels.get(n)), ...refs)
  }
  const link = (h) => labels.get(root(strip(h))) || 'Boşta'
  for (const [name, locations] of Object.entries(groups)) {
    const points = locations.split(' ')
    const separated = points.filter((h) => root(strip(h)) !== root(strip(points[0])))
    if (separated.length) {
      const affected = specs.filter(p => p.type === 'wire' && p.nets[0] === name &&
        root(strip(p.holes[0])) !== root(strip(p.holes[1])))
      report('Eksik bağlantı', netName(name) + ' · ' + holeName(points[0]) + ' ↔ ' + separated.map(holeName).join(', '),
        ...affected.map(p => p.ref))
    }
  }
  for (const spec of specs) {
    const p = byRef[spec.ref]
    if (!p?.installed) {
      report('Eksik parça', partName(spec, side), spec.ref)
      continue
    }
    // A wire to an unused strip can carry the correct voltage while adding
    // an unintended connection. Compare both ends before their union.
    if (p.type === 'wire')
      for (const h of p.holes) {
        if (!expected.has(strip(h))) report('Fazladan bağlantı', describe(p.ref) + ' · ' + holeName(h) + ' → ' + netName(link(h)), p.ref)
      }
    const actual = p.holes.map(link)
    if (p.type === 'electrolytic' && actual[0] === spec.nets[1] && actual[1] === spec.nets[0]) {
      report('Ters kutuplama', describe(p.ref) + ' · Gücü kes. Şeritli eksi bacağı toprağa bağla. Simülasyonda bu kat kapatıldı.', p.ref)
      continue
    }
    const symmetric = ['ceramic', 'resistor', 'wire'].includes(p.type)
    const swap =
      symmetric &&
      spec.holes.every((h, i) => pin(p.ref, 1 - i) === root(strip(h)) && actual[1 - i] === spec.nets[i])
    if (!swap)
      spec.nets.forEach((net, i) => {
        if (actual[i] !== net || pin(p.ref, i) !== root(strip(spec.holes[i])))
          report(
            'Hatalı bağlantı',
            describe(p.ref) + ' · ' + pinName(p, i) + ' · ' + holeName(p.holes[i]) + ' · ' + netName(actual[i]) + ' → ' + netName(net),
            p.ref,
          )
      })
  }
  for (const p of parts)
    if (p.installed && !specs.some((s) => s.ref === p.ref)) report('Fazladan parça', describe(p.ref), p.ref)
  return {
    issues,
    used,
    link,
    connected,
    short: !!shorts.size,
    ok: (ref) => !!byRef[ref]?.installed && !errors.has(ref),
  }
}
export function analyze(boards) {
  const t = checkBoard('tx', boards.tx),
    r = checkBoard('rx', boards.rx)
  const txOk = (...refs) => !t.short && refs.every(t.ok)
  const rxOk = (...refs) => !r.short && refs.every(r.ok)
  const either = (board, ref, to, i) => board.connected(ref, 0, to, i) || board.connected(ref, 1, to, i)
  const unsafe = board => board.issues.some(issue => issue.kind === 'Ters kutuplama')
  const state = {
    pb4: t.ok('U1'),
    led:
      !unsafe(t) && txOk('U1', 'R_B', 'Q1', 'R_LED', 'D1') &&
      t.connected('Q1', 0, 'U1', 3) &&
      either(t, 'R_B', 'U1', 14) &&
      either(t, 'R_LED', 'U1', 18),
    power:
      !unsafe(r) && rxOk('U1', 'U2', 'R_D1', 'R_D2') &&
      r.connected('U2', 7, 'U1', 28) &&
      r.connected('U2', 3, 'U1', 16) &&
      either(r, 'R_D2', 'U1', 16),
    diode: r.connected('D1', 0, 'U1', 16) && r.connected('D1', 1, 'U2', 5),
    reversed: r.connected('D1', 1, 'U1', 16) && r.connected('D1', 0, 'U2', 5),
    feedback: r.ok('R_F'),
    cf: r.ok('C_F'),
    hpf: rxOk('C_HPF', 'R_HPF') && either(r, 'R_HPF', 'U2', 4) && either(r, 'C_HPF', 'U2', 6),
    // R2 ve R3 paralel 100 kΩ: ikisi takılıyken 50 kΩ (×6), biri eksikse 100 kΩ (×11).
    gain: ((n) => (!n ? 0 : r.ok('R1') ? 1 + 100 / n / 10 : 1))(['R2', 'R3'].filter(r.ok).length),
    adc: r.ok('R_ADC') && either(r, 'R_ADC', 'U1', 26),
    rc: r.ok('C_ADC'),
    noisy: !r.ok('C_dec') || !r.ok('C_mid') || !r.ok('C_mid2') || !t.ok('C1') || !t.ok('C2'),
  }
  return { tx: t, rx: r, issues: [...t.issues, ...r.issues], state }
}
