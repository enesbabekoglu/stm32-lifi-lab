import { holeName, partName } from '../ui/names.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { model, position } from '../models/index.js'
import { nearest, translate } from '../circuit/components.js'
import { workMat, contact, infrared } from './bench.js'
import { createLab } from './lab.js'
import { rendererFor } from './render.js'

export const views = ['Genel bakış', 'Verici', 'Alıcı', 'Optik eksen', 'Geliştirme kartı yakından', 'İşlemsel yükselteç yakından', 'Direnç bantları',
  'Deney tahtaları', 'Bilgisayarlar', 'Verici bilgisayarı', 'Alıcı bilgisayarı', 'Osiloskop', 'Multimetre',
  'Ölçüm noktaları', 'Verici USB bağlantısı', 'Alıcı USB bağlantısı']
const V = (...v) => new T.Vector3(...v)
export async function createScene(canvas, boards, events) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 0.7, 8500)
  const renderer = await rendererFor(canvas, scene, camera)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.14
  controls.maxPolarAngle = Math.PI * 0.49
  controls.minDistance = 16
  controls.maxDistance = 7500
  controls.zoomToCursor = true
  const nodes = new Map(),
    bases = { tx: new T.Group(), rx: new T.Group() },
    objects = []
  const rings = new T.Group(),
    pulses = [],
    ir = infrared(scene)
  bases.tx.add(contact())
  bases.rx.add(contact())
  scene.add(await workMat(renderer.anisotropy), bases.tx, bases.rx, rings)
  let dirty = true,
    shadow = true,
    focus,
    hover,
    drag,
    down,
    move,
    guide = false,
    shield = true
  let width,
    height,
    distance = 15,
    view = 0,
    flight,
    detail,
    follow
  function invalidate() {
    dirty = true
  }
  function replace(p) {
    const node = nodes.get(p),
      old = node.children[0]
    if (old) node.remove(old)
    const g = model(p)
    if (p.type === 'bpw34') g.getObjectByName('Işık siperi').visible = shield
    node.add(g)
    node.userData.mount = p.holes.join()
    g.traverse((o) => {
      const materials = Array.isArray(o.material) ? o.material : [o.material]
      for (const mat of materials) if (mat?.map) mat.map.anisotropy = renderer.anisotropy
    })
    dirty = shadow = true
  }
  for (const side of ['tx', 'rx']) {
    const board = {
      ref: 'BB',
      type: 'breadboard',
      value: '400 delikli deney tahtası',
      holes: [],
      installed: true,
    }
    for (const p of [board, ...boards[side]]) {
      const node = new T.Group()
      node.userData = { p, side, level: 0 }
      bases[side].add(node)
      nodes.set(p, node)
      if (p !== board) objects.push(node)
      replace(p)
    }
  }
  const boardNode = (side, ref) => nodes.get(boards[side].find((p) => p.ref === ref))
  const lab = createLab(scene, bases, boardNode, invalidate, () => { dirty = shadow = true })
  for (const root of lab.roots) nodes.set(root.userData.p, root)
  const txDiode = boardNode('tx', 'D1'),
    rxDiode = boardNode('rx', 'D1')
  const initialTip = new T.Box3().setFromObject(txDiode).max.x
  const tipOffset = initialTip - position('30e').x
  const windowOffset = 1.6
  const diodeAt = (node, offset) => {
    const [a, b] = node.userData.p.holes.map(position)
    return a
      .lerp(b, 0.5)
      .add(node.parent.position)
      .add(V(offset, 4.8, 0))
  }
  function space(cm) {
    distance = cm
    bases.tx.position.x = -cm * 5 - initialTip
    bases.rx.position.x = cm * 5 - position('2e').x + windowOffset
    lab.space()
    if (focus && !focus.userData.p.installed) targets(focus.userData.p)
    dirty = shadow = true
    preset(view, false)
  }
  function preset(index, animate = true) {
    follow = null
    view = index
    const x = bases.tx.position.x,
      y = bases.rx.position.x
    const screen = side => {
      const panel = lab.computers[side].group.getObjectByName('LCD')
      return [panel.getWorldPosition(V()), panel.getWorldDirection(V()).add(V(0, 0.045, 0)), 347, 260]
    }
    const connector = side => {
      const board = boardNode(side, 'U1').children[0]
      return [board.localToWorld(V(-14, 5, 0)), V(side === 'tx' ? -0.38 : 0.38, 1.25, 1), 65, 39]
    }
    const meter = lab.meter.group
    const [target, dir, w, h] = [
      [V(0, 57, -133), V(0, 0.78, 1), 1180, 685],
      [V(x, 3, 0), V(-0.12, 1.3, 1), 119, 89],
      [V(y, 4, 0), V(0.13, 1.3, 1), 119, 89],
      [V(0, 5, 0), V(-0.41, 0.36, 1), distance * 10 + 94, 78],
      [V(x - 20, 4, 0), V(-0.34, 1.55, 1), 67, 44],
      [V(y - 23, 4, 0), V(-0.12, 1.26, 1), 44, 34],
      [V(y - 17, 2, 11), V(-0.15, 1.24, 1), 30, 18],
      [V((x + y) / 2 + 7, 4, 0), V(0.17, 1.09, 1), (y - x + 84) * 1.235, 110],
      [V(0, 85, -270), V(0, 0.42, 1), 1230, 429],
      screen('tx'), screen('rx'),
      [lab.scope.group.localToWorld(V(-62, 80, 53)), V(0.06, 0.09, 1), 199, 127],
      [meter.localToWorld(V(0, 63, 11)), V(0, 1, 0.24), 119, 171],
      [V(y - 30, 8, 13), V(-0.14, 2.8, 1), 154, 156],
      connector('tx'), connector('rx'),
    ][index]
    const r = Math.max(w / camera.aspect, h) / (2 * Math.tan((camera.fov * Math.PI) / 360))
    const eye = dir.setLength(r).add(target)
    if (animate)
      flight = {
        from: camera.position.clone(),
        start: controls.target.clone(),
        target,
        eye,
        time: performance.now(),
      }
    else {
      flight = null
      camera.position.copy(eye)
      controls.target.copy(target)
      controls.update()
    }
    events.view(index)
    invalidate()
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.resize(width, height)
    const pending = follow
    preset(view, false)
    follow = pending
  }
  space(15)
  new ResizeObserver(resize).observe(canvas)
  resize()
  controls.addEventListener('change', invalidate)
  controls.addEventListener('start', () => {
    follow = null
    flight = null
  })
  function show(p, installed, hidden = false, settle = false) {
    const node = nodes.get(p)
    if (node.userData.mount !== p.holes.join()) {
      replace(p)
      last = ''
    }
    if (settle) node.position.y = 0
    else if (!node.visible) node.position.y = 19
    node.visible = !hidden
    node.userData.level = installed ? 0 : 13
    if (p.type === 'nucleo') lab.board(node.userData.side)
    shadow = dirty = true
  }
  const ringGeometry = new T.RingGeometry(0.77, 1.24, 32).rotateX(-Math.PI / 2)
  const ringMaterials = [0x28ffde, 0xff6035].map(
    (color) =>
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        depthTest: false,
        opacity: 0.97,
        side: T.DoubleSide,
      }),
  )
  function targets(p, holes = p?.holes, bad = false) {
    rings.clear()
    if (p)
      for (const h of holes) {
        const marker = new T.Mesh(ringGeometry, ringMaterials[+bad])
        marker.position.copy(position(h)).add(nodes.get(p).parent.position)
        marker.position.y = 0.15
        marker.renderOrder = 50
        rings.add(marker)
      }
    invalidate()
  }
  const ray = new T.Raycaster()
  function pick(e) {
    const bounds = canvas.getBoundingClientRect()
    ray.setFromCamera(
      { x: ((e.clientX - bounds.left) / width) * 2 - 1, y: 1 - ((e.clientY - bounds.top) / height) * 2 },
      camera,
    )
  }
  function hit(e) {
    pick(e)
    const intersections = ray.intersectObjects(
      [...objects, ...lab.roots].filter(n => n.visible && n.parent.visible),
      true,
    )
    // Raycaster also returns children of invisible groups, including the removed tube.
    const first = intersections.find(({ object }) => {
      for (let o = object; o; o = o.parent) if (!o.visible) return false
      return true
    })
    if (!first) return null
    let o = first.object,
      info
    while (!o.userData.p) {
      info ??= o.userData.info
      o = o.parent
    }
    return { node: o, info, point: first.point }
  }
  const surface = new T.Plane(V(0, 1, 0), 0)
  function movePart(e) {
    pick(e)
    const { node, p, pin } = drag
    const point = ray.ray.intersectPlane(surface, V())
    if (!point) return
    point.sub(node.parent.position)
    const { id, distance } = nearest(point.x, point.z)
    let holes
    if (p.type === 'wire') {
      holes = [...p.holes]
      holes[pin] = id
    } else holes = translate(p.holes, pin, id)
    const ok = holes && distance < 3 && events.valid(p, holes)
    drag.holes = ok ? holes : null
    const shift = position(id).sub(position(p.holes[pin]))
    node.position.x = shift.x
    node.position.z = shift.z
    targets(p, holes || [id], !ok)
    events.hint(e, ok ? holes.map(holeName).join(' · ') : 'Bu konuma takılamaz')
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (guide || e.button !== 0) return
      down = { x: e.clientX, y: e.clientY, hit: hit(e) }
      const n = down.hit?.node,
        p = n?.userData.p
      if (p && !p.installed) {
        controls.enabled = false
        canvas.setPointerCapture(e.pointerId)
        const local = down.hit.point.clone().sub(n.parent.position)
        let pin = 0
        p.holes.forEach((h, i) => {
          if (position(h).distanceTo(local) < position(p.holes[pin]).distanceTo(local)) pin = i
        })
        drag = { p, node: n, pin }
      }
    },
    true,
  )
  canvas.addEventListener('pointermove', (e) => {
    if (guide) return
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) down.moved = true
    if (drag && down?.moved) movePart(e)
    else if (!e.buttons) move = e
    else clearHover()
  })
  function clearHover() {
    move = hover = null
    events.hint()
    canvas.style.cursor = 'grab'
    invalidate()
  }
  function release(e) {
    if (drag) {
      const { node, p, holes } = drag
      node.position.x = node.position.z = 0
      controls.enabled = true
      drag = null
      if (holes && e.type === 'pointerup') events.drop(p, holes)
      else targets(p)
      clearHover()
    } else if (down && !down.moved && e.type === 'pointerup')
      events.select(down.hit?.node.userData.p, down.hit?.info)
    down = null
  }
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('pointerleave', clearHover)
  function project(point) {
    const v = point.clone().project(camera)
    return {
      x: ((v.x + 1) * width) / 2,
      y: ((1 - v.y) * height) / 2,
      visible: v.z < 1 && v.z > -1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1,
    }
  }
  const probe = (side, h, y = 1) => project(position(h).add(bases[side].position).setY(y))
  const glow = new T.MeshBasicMaterial({ color: 0x00ffe5, depthTest: false, transparent: true })
  const dot = new T.SphereGeometry(0.93, 12, 8)
  for (const [side, ref] of [
    ['tx', 'W4'],
    ['tx', 'W1'],
    ['rx', 'W2'],
    ['rx', 'W7'],
    ['rx', 'W8'],
  ]) {
    const pulse = new T.Mesh(dot, glow)
    pulse.visible = false
    pulse.renderOrder = 10
    bases[side].add(pulse)
    pulses.push({ pulse, node: boardNode(side, ref) })
  }
  let last = ''
  function signal(tx, rx, light, phase = null, pathActive = true) {
    const key = [tx, rx, light, phase, pathActive].join()
    if (last === key) return
    last = key
    for (const [side, on] of [
      ['tx', tx],
      ['rx', rx],
    ])
      boardNode(side, 'U1').children[0].userData.leds?.LD3?.setOn(on)
    txDiode.children[0].userData.setEmission?.(light ? 1 : 0)
    ir(light, diodeAt(txDiode, tipOffset), distance * 10)
    for (const { pulse, node } of pulses) {
      const p = node.userData.p
      pulse.visible = phase !== null && p.installed && tx && (node.userData.side === 'tx' || pathActive)
      if (!pulse.visible) continue
      const wire = node.children[0].getObjectByName('Çok telli kablo')
      const local = wire.geometry.parameters.path.getPointAt(phase)
      pulse.position.copy(node.parent.worldToLocal(wire.localToWorld(local)))
    }
    invalidate()
  }
  function tick(now) {
    lab.tick(now)
    if (follow && now >= follow.at) preset(follow.view)
    if (flight) {
      const { from, start, target, eye, time } = flight,
        t = Math.min(1, (now - time) / 550),
        k = t * t * (3 - 2 * t)
      camera.position.lerpVectors(from, eye, k)
      controls.target.lerpVectors(start, target, k)
      if (t === 1) flight = null
      invalidate()
    }
    controls.update()
    if (move) {
      const found = hit(move)
      if (hover !== found?.node) invalidate()
      hover = found?.node
      const p = hover?.userData.p
      canvas.style.cursor = p ? (p.installed ? 'pointer' : 'move') : 'grab'
      events.hint(move, p?.type === 'equipment' ? found.info || p.title : p ? partName(p, hover.userData.side) : '')
      move = null
    }
    for (const n of objects) {
      const d = n.userData.level - n.position.y
      if (n.visible && d) {
        n.position.y += Math.abs(d) < 0.025 ? d : d * 0.22
        if (n.userData.p.type === 'nucleo') lab.board(n.userData.side)
        shadow = dirty = true
      }
    }
    if (!dirty) return
    // Keep sub-millimetre screen layers distinct even from across the desk.
    const near = Math.max(0.7, controls.getDistance() * 0.025)
    if (camera.near !== near) {
      camera.near = near
      camera.updateProjectionMatrix()
    }
    if (detail && detail.version !== lab.ledVersion) {
      renderer.boardDetail(detail.canvas, boardNode(detail.side, 'U1').children[0], detail.connecting)
      detail.version = lab.ledVersion
    }
    renderer.draw(hover || focus, shadow)
    events.overlay({
      view,
      project,
      probe,
      width,
      height,
      tx: project(V(bases.tx.position.x, 24, -16)),
      rx: project(V(bases.rx.position.x, 30, -16)),
      a: project(diodeAt(txDiode, tipOffset)),
      b: project(diodeAt(rxDiode, -windowOffset)),
    })
    dirty = shadow = false
  }
  return {
    tick,
    lab,
    preset,
    space,
    show,
    targets,
    signal,
    invalidate,
    select(p) {
      clearHover()
      focus = nodes.get(p)
      invalidate()
    },
    info: (p) => nodes.get(p).children[0].userData.info,
    illuminate(lux) {
      renderer.illuminance(lux)
      invalidate()
    },
    shroud(on) {
      shield = on
      rxDiode.getObjectByName('Işık siperi').visible = on
      shadow = dirty = true
    },
    walkthrough(id, canvas, next) {
      detail = canvas ? { canvas, side: id === 'upload-rx' ? 'rx' : 'tx', connecting: id === 'upload-connect' } : null
      follow = next ? { view: next[0], at: performance.now() + next[1] } : null
    },
    setGuide(on) {
      detail = follow = null
      guide = on
      if (on) this.shroud(false)
      if (!on) lab.step(null)
      clearHover()
    },
    cancelDrag() {
      if (!drag) return false
      release({ type: 'pointercancel' })
      return true
    },
    zoom(factor) {
      follow = flight = null
      camera.position.lerp(controls.target, 1 - factor)
      controls.update()
      invalidate()
    },
  }
}
