import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3, Box3, Matrix4} from 'three'
import {createBreadboard400,holePos,railPos} from '../breadboard.js'
import {bandCode,createResistor} from '../resistor.js'
import {createDIP8} from '../dip8.js'
import {createIRLed} from '../irLed.js'
import {createBPW34} from '../bpw34.js'
import {createTO92} from '../to92.js'
import {createJumper} from '../jumper.js'
import {createCeramicCap,createElectrolytic} from '../capacitors.js'

const near=(a,b)=>assert.ok(a.distanceTo(b)<1e-7,JSON.stringify([a,b]))
test('terminal coordinates, row order, pitch and channel',()=>{
  const zs=[13.97,11.43,8.89,6.35,3.81,-3.81,-6.35,-8.89,-11.43,-13.97]
  for(let c=1;c<=30;c++) zs.forEach((z,i)=>{
    near(holePos(c,'abcdefghij'[i]),new Vector3(-36.83+(c-1)*2.54,0,z))
  })
  assert.throws(()=>holePos(31,'a'),RangeError)
  assert.throws(()=>holePos(2,'k'),RangeError)
})
test('rail pitch, gaps and polarity',()=>{
  for(const [side,sign] of [['front',1],['back',-1]]) {
    for(const [line,z] of [['inner',20.57],['outer',23.11]]) {
      for(let i=1;i<=29;i++) {
        const point=()=>railPos(side,line,i+.5)
        if(i%6) near(point(),new Vector3(-35.56+(i-1)*2.54,0,z*sign))
        else assert.throws(point,RangeError)
      }
    }
  }
  const board=createBreadboard400()
  const points=board.userData.pins
  assert.equal(new Set(points.map(p=>p.position.toArray().join())).size,400)
  for(const [name,z] of [['F+',23.11],['B+',-20.57],['F-GND',20.57],['B-GND',-23.11]]) {
    near(points.find(p=>p.name===name+'@29.5').position,new Vector3(35.56,0,z))
  }
  assert.deepEqual(board.children.filter(m=>m.isInstancedMesh).map(m=>m.count),[400,400])
})
test('PDIP pin order from pin 1 at 5e',()=>{
  const dip=createDIP8({pin1:holePos(5,'e')})
  const holes=['5e','6e','7e','8e','8f','7f','6f','5f']
  holes.forEach(([c,r],i)=>near(dip.userData.pins[i].position,holePos(+c,r)))
})
test('four-band values and tolerance',()=>{
  for(const [value,code] of [[47,470],[68,680],[470,471],[1000,102],[4700,472],[10000,103],[22000,223],[47000,473]])
    assert.deepEqual(bandCode(value),[...String(code)].map(Number).concat(-1))
})
test('identity roots, pin positions, finite geometry and independent IR state',()=>{
  const a=holePos(30,'f'), b=holePos(30,'e'), pins={anode:a,cathode:b}
  const led=createIRLed({pins}), other=createIRLed({pins})
  led.userData.setEmission(2)
  assert.equal(led.getObjectByName('IR kamera parıltısı').visible,true)
  assert.equal(other.getObjectByName('IR kamera parıltısı').visible,false)
  for(const root of [led,createBPW34({pins:{anode:b,cathode:a}}),
    createResistor({pins:[a,b],ohms:47}),createResistor({pins:[a,b],mount:'standing',ohms:470}),
    createJumper({from:a,to:b,color:'red'}),createJumper({from:a,to:b,color:'white'}),
    createCeramicCap({pins:[a,b]}),createElectrolytic({pins:{plus:a,minus:b}}),
    createTO92({pins:{E:holePos(28,'b'),B:holePos(29,'b'),C:holePos(30,'b')}})]) {
    root.updateMatrixWorld()
    assert.equal(root.matrix.equals(new Matrix4()),true)
    const box=new Box3().setFromObject(root)
    assert.ok(box.min.y<0&&box.max.y>0)
    assert.ok(root.userData.info.description&&root.userData.pins.length>=2)
  }
})

test('package dimensions and common optical axis in board coordinates',()=>{
  function bounds(root,name) {
    root.updateMatrixWorld(true)
    return new Box3().setFromObject(root.getObjectByName(name),true)
  }
  function size(box,x,y,z) {
    assert.ok(box.getSize(new Vector3()).distanceTo(new Vector3(x,y,z))<.0001)
  }
  const dip=createDIP8({pin1:holePos(5,'e')})
  size(bounds(dip,'Çentikli PDIP-8'),9.27,3.3,6.35)
  size(bounds(dip,'Sekiz bacak'),9.14,5.605,7.87)
  const led=createIRLed({pins:{anode:holePos(30,'f'),cathode:holePos(30,'e')}})
  const photo=createBPW34({pins:{anode:holePos(2,'e'),cathode:holePos(2,'f')}})
  const dome=bounds(led,'Epoksi mercek'),window=bounds(photo,'Pencere')
  size(dome,8.7,5.8,5.8)
  size(window,.7,4.3,4.65)
  size(bounds(photo,'Işık siperi'),25,6.46,6.46)
  const axis=dome.getCenter(new Vector3()).setX(0)
  near(axis,window.getCenter(new Vector3()).setX(0))
  near(axis,new Vector3(0,4.8,0))
  assert.ok(dome.max.x>42&&window.min.x<holePos(2,'e').x)
  const wire=createJumper({from:holePos(4,'b'),to:railPos('front','inner',4.5),color:0x161616})
  size(bounds(wire,'Dupont · 2,54 mm'),2.54,14,2.54)
})
