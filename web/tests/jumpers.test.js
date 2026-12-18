import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { layout } from '../src/circuit/netlist.js'
import { grid } from '../src/circuit/components.js'
import { createJumper } from '../src/models/parts/jumper.js'

test('Dupont leads leave their housings vertically and clear each other', () => {
  for (const [side, parts] of Object.entries(layout())) {
    const leads = parts.filter((p) => p.type === 'wire')
    assert.equal(leads.length, side === 'tx' ? 5 : 12)
    const previous = []
    for (const lead of leads) {
      const [from, to] = lead.holes.map((hole) => {
        const { x, z } = grid.get(hole)
        return new Vector3(x, 0, z)
      })
      const jumper = createJumper({ ...lead, from, to })
      assert.equal(lead.kind, 'dupont')
      jumper.updateMatrixWorld(true)
      const shells = jumper.getObjectsByProperty('name', 'Dupont · 2,54 mm')
      assert.equal(shells.length, 2)
      shells.forEach((shell, i) => {
        const box = new Box3().setFromObject(shell, true)
        assert.ok(Math.abs(box.max.y - box.min.y - 14) < 1e-4)
        assert.ok(box.getCenter(new Vector3()).setY(0).distanceTo([from, to][i]) < 1e-4)
      })
      const mesh = jumper.getObjectByName('Çok telli kablo')
      const { path, radius } = mesh.geometry.parameters
      assert.ok(path.getTangentAt(0).y > 0.999 && path.getTangentAt(1).y < -0.999)
      const points = path.getSpacedPoints(200).map((p) => mesh.localToWorld(p))
      const peak = Math.max(...points.map((p) => p.y))
      assert.ok(peak < 25 && points[100].y < peak - 1)
      assert.ok(Math.abs(path.getLength() - 60) < 0.12)
      for (const a of points) {
        for (const b of previous) assert.ok(a.distanceTo(b) > 2 * radius, lead.ref)
      }
      previous.push(...points)
    }
  }
})
