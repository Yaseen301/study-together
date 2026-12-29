import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// All scatter is seeded. Friends in the same garden see the same stepping stones
// and flowers. Tiny details of the same shape share a single instanced draw.
export function buildGarden() {
  const root = new THREE.Group()
  root.name = 'Blossom garden'
  const seats = []
  const obstacles = []
  const block = (x, z, w, d) => obstacles.push({ x, z, w, d })
  const pi = Math.PI
  const tau = pi * 2
  let seed = 31763
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const between = (a, b) => a + random() * (b - a)
  const pick = list => list[Math.floor(random() * list.length)]
  const clay = new THREE.MeshLambertMaterial()
  const light = new THREE.MeshBasicMaterial()
  const ball = new THREE.SphereGeometry(1, 12, 8)
  const bud = new THREE.SphereGeometry(1, 8, 6)
  const tiny = new THREE.SphereGeometry(1, 6, 4)
  const cube = new RoundedBoxGeometry(1, 1, 1, 1, .095)
  const board = new THREE.BoxGeometry()
  const rod = new THREE.CylinderGeometry(1, 1, 1, 10)
  const branch = new THREE.CylinderGeometry(.64, 1, 1, 10)
  const ring = new THREE.TorusGeometry(1, .115, 6, 16)
  const handle = new THREE.TorusGeometry(1, .105, 6, 16, pi)
  const batches = new Map()
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  const up = new THREE.Vector3(0, 1, 0)
  const v = new THREE.Vector3()

  function add(shape, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, mat = clay) {
    if (shape === bud && Math.max(w,h,d) < .2) shape = tiny
    let batch = batches.get(shape)
    if (!batch) {
      batch = { mat, parts: [] }
      batches.set(shape, batch)
    }
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    if (rx?.isQuaternion) transform.quaternion.copy(rx)
    else transform.rotation.set(rx, ry, rz)
    transform.updateMatrix()
    batch.parts.push([transform.matrix.clone(), tint])
  }
  function finish(group) {
    for (const [shape, { mat, parts }] of batches) {
      const mesh = new THREE.InstancedMesh(shape, mat, parts.length)
      for (const [i, [matrix, tint]] of parts.entries()) {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color.set(tint))
      }
      mesh.castShadow = mesh.receiveShadow = mat === clay
      group.add(mesh)
    }
    batches.clear()
  }
  function stem(tint, x1, y1, z1, x2, y2, z2, r, taper = false) {
    v.set(x2 - x1, y2 - y1, z2 - z1)
    const length = v.length()
    const q = new THREE.Quaternion().setFromUnitVectors(up, v.normalize())
    add(taper ? branch : rod, tint, (x1+x2)/2, (y1+y2)/2, (z1+z2)/2, r, length, r, q)
  }
  function curve(tint, points, radius, n = 10) {
    const line = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
    const tube = new THREE.TubeGeometry(line, n, radius, 6, false)
    add(tube, tint, 0, 0, 0, 1, 1, 1)
    return line
  }
  function slab(tint, y, w, d, h, r, edge) {
    const s = new THREE.Shape()
    const a = w/2 - r, b = d/2 - r
    s.absarc(a, b, r, 0, pi/2)
    s.absarc(-a, b, r, pi/2, pi)
    s.absarc(-a, -b, r, pi, 1.5*pi)
    s.absarc(a, -b, r, 1.5*pi, tau)
    s.closePath()
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: h - edge*2, bevelThickness: edge, bevelSize: edge,
      bevelSegments: 3, curveSegments: 5
    })
    geo.rotateX(-pi/2)
    add(geo, tint, 0, y-h+edge, 0, 1, 1, 1)
  }
  slab(0xb96b4a, -.51, 12.82, 9.32, .46, 1, .14)
  slab(0xdf945e, -.22, 13.04, 9.54, .53, 1.1, .14)
  slab(0x81ad55, -.135, 13.17, 9.67, .26, 1.18, .11)
  slab(0xadd66f, 0, 13.21, 9.71, .30, 1.18, .13)

  // Soft contact at the edges of the table legs and under dense foliage.
  const pixels = new Uint8Array(32 * 32 * 4)
  for (let j = 0; j < 32; j++) {
    for (let i = 0; i < 32; i++) {
      const a = Math.max(0, 1 - ((i-15.5)**2 + (j-15.5)**2)/240)
      pixels.set([255, 255, 255, Math.round(150 * a*a)], 4 * (i + j*32))
    }
  }
  const fade = new THREE.DataTexture(pixels, 32, 32)
  fade.magFilter = THREE.LinearFilter
  fade.needsUpdate = true
  const soft = new THREE.MeshBasicMaterial({ map: fade, transparent: true, depthWrite: false })
  const flat = new THREE.PlaneGeometry().rotateX(-pi/2)
  function shade(x, z, w, d) {
    // Keep the soft shadow within the island at the outer hedgerow.
    const tx = THREE.MathUtils.clamp(x,-5.82,5.82)
    const tz = THREE.MathUtils.clamp(z,-4.04,4.04)
    const width = Math.min(w,2*(6.5-Math.abs(tx)))
    const depth = Math.min(d,2*(4.73-Math.abs(tz)))
    add(flat, 0x4c783e, tx,.007,tz,width,1,depth, 0,0,0, soft)
  }
  const pale = 0xffedc6, bark = 0xa25e3c, honey = 0xd68d52, cedar = 0xbc7146
  const leaves = [0x51995b, 0x79b95b, 0x97c252, 0x64ac66]
  const petals = [0xff859c, 0xffcf54, 0xfffbdb, 0xfffbdb, 0xed6785]
  const stones = [0xf0d49d, 0xffe4b1, 0xf9dba9, 0xf5ce92]

  function daisy(x, y, z, r, tint) {
    for (let j=0; j<5; j++) {
      const a = tau*j/5
      add(bud, tint, x + r*.58*Math.sin(a), y + r*.5*Math.cos(a),
        z - r*.31*Math.cos(a), r*.41, r*.47, r*.31, -.56, 0, -a)
    }
    add(bud, 0xffbc39, x, y+.11*r, z+.19*r, .37*r,.35*r,.34*r)
  }
  function sprouts(x, z, s, y = 0) {
    for (let j=-1; j<=1; j++) {
      add(bud, pick(leaves), x + j*s*.5, y+s*.42, z + between(-.04,.04),
        s*.27, s*between(.65,.95), s*.19, 0, 0, j*-.6)
    }
  }
  function flowers(x, z, count) {
    for (let i = 0; i < count; i++) {
      const xx = x + between(-.25,.25), zz = z + between(-.2,.2)
      const h = between(.17,.39)
      stem(0x438e55, xx,0,zz, xx,h,zz, .012)
      add(bud, 0x6cac46, xx+.06,h*.42,zz, .04,.102,.035, 0,0,-.92)
      daisy(xx, h, zz, between(.078,.123), pick(petals))
    }
  }
  function hedge(x, z, s, bloom = true) {
    block(x,z,s*1.35,s*1.03)
    shade(x, z, s*3.6,s*2.55)
    add(ball, 0x539e58, x,.2*s,z, s*.95,s*.6,s*.77)
    for (let i = 0; i < 6; i++) {
      const a = i*tau/6
      const size = between(.32,.55)*s
      add(bud, pick(leaves), x+s*.63*Math.sin(a), s*.3, z+s*.44*Math.cos(a),
        size,size*between(.85,1.32),size)
    }
    add(bud, 0x84bf5a, x-.09*s,.52*s,z, .62*s,.54*s,.52*s)
    if (bloom) {
      const tint = pick(petals)
      daisy(x+.35*s,.76*s,z+.56*s,.15*s,tint)
      daisy(x-.29*s,.63*s,z+.72*s,.12*s,tint)
      daisy(x,.96*s,z+.26*s,.13*s,tint)
    }
  }

  // A broken line of pavers leaves the study area open to walk through.
  const pavers = [
    [-.79,4.24,.53],[-.46,3.52,.45],[.01,2.96,.42],[.48,2.33,.47],
    [.77,1.68,.39],[1.03,1.08,.38],[1.18,.39,.46],[1.35,-.36,.46],
    [1.2,-1.19,.48],[1.09,-1.92,.37],[1.16,-2.6,.42],[1.16,-3.39,.51],
    [1.18,-4.15,.52]
  ]
  for (const [x,z,s] of pavers) {
    const yaw = between(-.55,.55)
    add(rod, 0xc39d6b, x,.017,z, s*1.18,.045,s*.71, 0,yaw,0)
    add(rod, pick(stones), x,.044,z, s*1.14,.03,s*.68, 0,yaw,0)
    for (let i=0; i<2; i++) {
      const r = between(.045,.11)
      add(bud, pick(stones), x+between(.57,.78)*(i===0 ? 1:-1),.01,z+between(-.3,.3), r,.03,r*.7)
    }
  }
  for (let i=0; i<135; i++) {
    const x = between(-6.06,6.06), z = between(-4.3,4.3)
    if (pavers.some(([px,pz]) => Math.hypot(x-px,z-pz)<.65)) continue
    if (i%4 === 0) sprouts(x,z,between(.08,.16))
    else {
      const tint = pick([0xc0df7b,0xa2cd62,0xd6e687])
      add(bud, tint,x,.001,z, .094,.016,.053)
      add(bud, tint,x+.12,.002,z-.05, .042,.013,.029)
    }
  }

  // Whitewashed pickets along the two far edges.
  function fence(x,z,dx,dz,n) {
    const t = .43
    for (const y of [.25,.59]) {
      add(cube, 0xe8ba8c, x+dx*t*(n-1)/2, y, z+dz*t*(n-1)/2,
        dx ? t*n : .105,.126,dz ? t*n : .105)
    }
    for (let i=0; i<n; i++) {
      const xx = x+dx*t*i+dz*.06, zz = z+dz*t*i+dx*.06
      const h = .86 + .047*Math.sin(i*1.22)
      add(cube, pale, xx,h/2,zz, dx ? .28:.1,h,dz ? .28:.1)
      add(bud, 0xbc8559, xx+dz*.061,.6,zz+dx*.061, .023,.023,.023)
    }
  }
  fence(-5.53,-4.49,1,0,14)
  fence(2,-4.49,1,0,10)
  fence(-6.22,-3.62,0,1,17)
  fence(6.16,-3.58,0,1,6)
  block(0,-4.52,12.78,.34)
  block(-6.26,0,.39,8.2)
  block(6.2,-2.36,.38,3.25)
  for (let i=0; i<12; i++) {
    if (i !== 6 && i !== 7) hedge(i-5.6,-4.24,between(.68,.97), i%3===0)
  }
  for (let i=0; i<8; i++) hedge(-6.07,i-3.56,between(.56,.77), i%2===0)

  // A garden arch with a latched wooden gate, roses and warm bulbs.
  for (const x of [.28,2.08]) {
    add(cube, cedar, x,1.14,-4.26, .18,2.28,.2)
    add(cube, honey, x,2.24,-4.26, .27,.14,.27)
    add(bud, pale, x,2.39,-4.26, .11,.11,.11)
    for (let i=0; i<6; i++) {
      const a = i*1.52
      add(bud, pick(leaves), x+.12*Math.sin(a),.98+i*.24,-4.17+.08*Math.cos(a),
        .15,.096,.1, .3,0,Math.sin(a))
    }
  }
  for (let i=0; i<7; i++) {
    const h = .88 + Math.sin(i*pi/6)*.18
    add(cube, honey, .49+i*.23,h/2,-4.23, .205,h,.09)
  }
  for (const y of [.22,.7]) add(cube, cedar, 1.18,y,-4.15, 1.65,.11,.08)
  stem(cedar,.43,.2,-4.15,1.93,.7,-4.15,.056)
  add(bud, 0xffc252, 1.74,.74,-4.08, .077,.077,.077)
  curve(honey, [[.12,2.11,-4.28],[.65,2.62,-4.28],[1.18,2.73,-4.28],
    [1.71,2.62,-4.28],[2.24,2.11,-4.28]], .12, 18)
  for (let i=0; i<=14; i++) {
    const a = i*pi/14, x=1.18+1.02*Math.cos(a), y=2.15+.61*Math.sin(a)
    add(bud,pick(leaves), x,y,-4.19, .21,.175,.18)
    if (i%2 === 0) daisy(x,y+.04,-4.05,.128,pick([0xff737c,0xffd3d1,0xff9d9b]))
  }
  block(1.18,-4.26,2.16,.36)
  const bulb = new THREE.SphereGeometry(1, 9, 6)
  function lanterns(points) {
    const path = curve(0x784531,points,.018,24)
    for (let i=1; i<=9; i++) {
      const p = path.getPointAt(i/10)
      add(rod, 0x8b573b, p.x,p.y-.055,p.z, .035,.15,.035)
      add(bulb, i%2 ? 0xfff6ac:0xffdeb3, p.x,p.y-.17,p.z, .083,.106,.083,0,0,0,light)
    }
  }
  lanterns([[-5,3.03,-2.65],[-2.3,2.16,-3.6],[.29,2.27,-4.26]])
  lanterns([[2.08,2.27,-4.26],[3.7,1.84,-3.99],[5.32,2.65,-3.29]])

  // Tapered forks disappear into overlapping banks of spring blossom.
  function cherry(x,z,s,mirror) {
    block(x,z,1.37*s,1.24*s)
    shade(x,z,3.8*s,2.9*s)
    function limb(x1,y1,z1,x2,y2,z2,r) {
      stem(bark,x+x1*s*mirror,y1*s,z+z1*s, x+x2*s*mirror,y2*s,z+z2*s,r*s,true)
      add(ball, bark,x+x2*s*mirror,y2*s,z+z2*s,r*s*.65,r*s*.65,r*s*.65)
    }
    limb(0,.02,0,-.11,1.41,0,.355)
    limb(-.11,1.38,0,.22,2.4,-.09,.235)
    limb(.22,2.4,-.09,.1,3.51,-.24,.154)
    limb(-.1,1.08,0,-.79,2.06,.18,.175)
    limb(-.79,2.06,.18,-1.12,2.98,.21,.11)
    limb(.07,1.96,0,1.13,2.96,.11,.145)
    limb(.55,2.39,.05,1,2.68,.74,.084)
    limb(-.79,2.06,.18,-.91,2.62,.78,.08)
    for (let j=0; j<5; j++) {
      const a = j*tau/5
      limb(0,.24,0,.66*Math.sin(a),.036,.66*Math.cos(a),.168)
    }
    const rosy = [0xf6809d,0xf593ae,0xffabbc,0xffb6c1]
    const nimbus = [
      [-1.22,2.90,.18,.88],[1.11,3.02,.2,.87],[-.59,3.17,.92,.84],
      [.4,2.97,.9,.73],[-.19,3.11,-.94,1.18],[.16,3.57,.13,1.31],
      [-.94,3.56,-.25,.92],[.73,3.62,-.34,.96],[-.18,4.17,.11,.84]
    ]
    for (let j=0; j<nimbus.length; j++) {
      const [xx,yy,zz,size] = nimbus[j]
      const X=x+xx*s*mirror, Y=yy*s, Z=z+zz*s, r=size*s
      const tint = j < 4 ? 0xf689a5 : 0xffafbf
      add(ball,tint,X,Y,Z, r,.78*r,r)
      for (let k=0; k<7; k++) {
        const a = k*tau/7
        const rad = r*between(.36,.54)
        const h = between(.04,.37)
        const c = j>=5 ? pick([0xffa8bc,0xffc6cb,0xffb1bc,0xffbacb]) : pick(rosy)
        add(ball,c,X+.73*r*Math.sin(a),Y+h*r,Z+.71*r*Math.cos(a),rad,rad*.86,rad)
      }
      add(ball, j<5 ? 0xffa0b3:0xffc3ca, X-.04*r,Y+.54*r,Z+.1*r,.7*r,.45*r,.62*r)
      daisy(X+.32*r,Y+.8*r,Z+.5*r,.16*s,0xffeedb)
      daisy(X-.14*r,Y+.15*r,Z+1.11*r,.13*s,0xffd6d3)
    }
    for (let j=0; j<38; j++) {
      const a = random()*tau, r=between(.36,1.8)*s
      add(bud, pick(rosy), x+r*Math.sin(a),.019,z+r*.71*Math.cos(a), .059,.017,.037,0,a*2,0)
    }
    for (const dx of [-.54,.53]) hedge(x+dx*s,z+.06,.64*s,false)
    flowers(x-.19,z+.58,5)
  }
  cherry(-4.91,-2.34,.97,1)
  cherry(5.19,-3.12,.82,-1)

  // A little hanging birdhouse.
  stem(0x8e5937,-4.1,2.5,-1.69, -4.1,1.9,-1.69,.018)
  add(cube,0xffc85e, -4.1,1.61,-1.69, .54,.55,.43)
  for (const dx of [-1,1]) {
    add(cube,0xda5c52,-4.1+dx*.17,1.9,-1.69,.46,.084,.58,0,0,-.58*dx)
  }
  add(rod,0x723e30,-4.1,1.68,-1.47,.113,.034,.113,pi/2)
  add(rod,0x985136,-4.1,1.465,-1.408,.031,.166,.031,pi/2)

  function cup(x,y,z,tint) {
    add(rod, tint, x,y+.11,z, .127,.212,.127)
    add(rod,0x834631,x,y+.218,z,.105,.009,.105)
    add(ring,tint,x+.111,y+.127,z,.103,.078,.14)
    add(bud,0xffdfad,x+.034,y+.224,z-.021,.042,.005,.026)
  }
  function desk(x,z,cushion) {
    const cz=z-.86
    block(x,z,3.44,1.09)
    shade(x,z,5.23,2.59)
    for (const dx of [-1,1]) {
      const sx = x+.85*dx
      seats.push({x:sx,z:cz,yaw:0})
      shade(sx,cz,1.55,1.54)
      for (const rx of [-1,1]) {
        for (const rz of [-1,1]) {
          stem(cedar,sx+rx*.285,.015,cz+rz*.25,sx+rx*.224,.395,cz+rz*.195,.049)
        }
        stem(honey,sx+rx*.276,.352,cz-.26,sx+rx*.301,.924,cz-.355,.055)
      }
      add(cube, honey,sx,.353,cz,.79,.112,.72)
      add(cube, cushion,sx,.44,cz,.744,.08,.674)
      add(cube, honey,sx,.856,cz-.348,.79,.266,.107,.13)
      add(bud,0xffdb9a,sx,.865,cz-.281,.051,.051,.021)
      add(cube,cedar, x+dx*1.29,.325,z, .144,.63,.52)
      add(cube,honey, x+dx*1.29,.08,z,.225,.15,.94)
      add(cube,0xa35b37, x+dx*1.3,.63,z,.234,.12,.95)
    }
    add(cube,0xac6035, x,.64,z,3.27,.17,.86)
    add(cube,0xbe693e, x,.748,z,3.43,.104,1.04)
    for (let j=0; j<4; j++) {
      const zz = z+(j-1.5)*.266
      add(cube,j%2 ? 0xedac6a:0xf8bc7b,x,.805,zz,3.465,.11,.258)
      for (const dir of [-1,1]) {
        add(bud,0xc08048, x+dir*1.536,.861,zz,.026,.003,.026)
        add(bud,0xe49e5b, x+dir*between(.4,1.3),.861,zz+.056,.164,.002,.012)
      }
    }
    // The flower jar and mugs leave space for both laptops.
    add(rod, pale,x,.97,z+.1,.134,.217,.134)
    add(rod, 0xff916c,x,1.051,z+.1,.152,.071,.152)
    for (let j=-1; j<=1; j++) {
      const top = j ? 1.288:1.417
      stem(0x588443,x,1,z+.1,x+j*.129,top,z+.082,.013)
      daisy(x+j*.129,top,z+.082,.088,j ? 0xff7797:0xfff2d5)
    }
    cup(x-1.475,.86,z+.15,0xfff0cb)
    cup(x+1.431,.86,z+.15,cushion)
  }
  desk(-1.7,-1.76,0xf49786)
  desk(3.37,-.1,0x74c6ae)

  // The pond is a stack of concentric, slightly irregular contours.
  const px = -3.59, pz = 1.36
  block(px,pz,3.9,2.86)
  function shore(a) {
    const r=1+.08*Math.sin(3*a) + .048*Math.cos(5*a)
    return [2.02*r*Math.cos(a),1.53*r*Math.sin(a)]
  }
  const outline = new THREE.Shape()
  outline.moveTo(...shore(0))
  for (let j=1; j<=72; j++) outline.lineTo(...shore(j*tau/72))
  const pond = new THREE.ShapeGeometry(outline).rotateX(-pi/2)
  for (const [size,y,tint] of [
    [1.069,.022,0x87b75d],[1.043,.027,0xfadea0],[1,.035,0x9ee1c7],
    [.907,.041,0x78cfc4],[.704,.047,0x62bfc3]
  ]) add(pond,tint,px,y,pz,size,1,size)
  for (let i=0; i<41; i++) {
    const a = tau*i/41
    if (Math.sin(3*a) < -.42) continue
    const [x,z] = shore(a)
    const r=between(.112,.293)
    add(bud,pick([0x97958c,0xb2ada0,0xe0d4b7,0xbcb8ab]),px+x,.06,pz-z,
      r,r*between(.61,1.16),r*.84,0,a,0)
    if (i%3===0) sprouts(px+x*1.113,pz-z*1.117,.245)
  }
  function reeds(x,z) {
    for (let j=-1; j<=1; j++) {
      const h = between(.53,.82)
      stem(0x778830,x+j*.13,.035,z, x+j*.205,h,z,.017)
      add(bud,0xa85b37,x+j*.2,h,z,.055,.153,.055,0,0,-.107*j)
      sprouts(x+j*.092,z+.022,.279)
    }
  }
  reeds(-5.1,.48)
  reeds(-2.89,2.69)
  reeds(-2.31,.29)
  const pad = new THREE.CylinderGeometry(1,1,1,18,1,false,.57,5.79)
  for (const [x,z,r,bloom] of [
    [-4.73,.96,.294,true],[-4.29,.77,.18,false],[-4.75,1.5,.166,false],
    [-2.36,1.82,.294,true],[-2.23,1.34,.155,false],[-3.75,2.45,.226,false]
  ]) {
    add(pad,0x439b70,x,.066,z,r,.04,r,0,random()*tau,0)
    if (bloom) {
      for (let i=0; i<8; i++) {
        const a = i*tau/8
        add(bud,i%2 ? 0xffb2c7:0xffedf1, x+.084*Math.sin(a),.163,z+.084*Math.cos(a),
          .066,.098,.066,.67,a,0)
      }
      add(bud,0xffd54f,x,.214,z,.083,.064,.083)
    }
  }
  for (const [x,z] of [[-4.57,2.036],[-2.79,.66],[-3.71,.333],[-5.15,1.87],[-3.22,2.25]]) {
    add(bud,0xcbf2e1,x,.061,z,.156,.008,.032)
    add(bud,0xb6f1dc,x+.166,.057,z+.083,.078,.007,.023)
  }

  // Gingham picnic rug, woven basket and a stack of well-used books.
  function picnic(x,z) {
    block(x+.63,z-.21,1,.82)
    add(cube,0xfff0d0,x,.027,z,2.65,.042,1.67)
    for (let i=-4; i<=4; i++) {
      for (let j=-2; j<=2; j++) {
        const tint = i%2 ? (j%2 ? 0xe76c6d : 0xffa599) : (j%2 ? 0xffa599 : 0xffe8c6)
        add(board,tint,x+i*.283,.049,z+j*.304,.284,.012,.305)
      }
    }
    for (const dir of [-1,1]) {
      for (let j=0; j<15; j++) {
        add(cube,0xffefca,x+dir*1.36,.026,z+(j-7)*.108,.133,.024,.042)
      }
    }
    const bx=x+.64, bz=z-.237
    add(cube,cedar,bx,.274,bz,.84,.428,.637)
    for (let i=0; i<4; i++) {
      add(cube,honey,bx,.108+.098*i,bz,.854,.075,.648)
    }
    for (let i=-2; i<=2; i++) {
      add(cube,0xecad66,bx+.152*i,.269,bz,.048,.397,.66)
    }
    add(cube,0xebac65,bx,.474,bz,.905,.097,.703)
    add(cube,bark,bx,.526,bz,.812,.029,.643)
    add(handle,cedar,bx,.481,bz,.436,.574,.414)
    for (let k=-1; k<=1; k++) {
      const xx=bx+k*.218, zz=bz+.094
      add(bud, k ? 0xe9584e : 0xffb835,xx,.572,zz,.125,.127,.128)
      add(bud,0x639256,xx+.036,.69,zz,.032,.073,.033,0,0,-.84)
    }
    add(ball,0xf2ae5b,bx-.093,.682,bz-.114,.137,.347,.122,0,0,.392)
    for (let k=0; k<3; k++) {
      add(bud,pale,bx-.076*k,.655+.093*k,bz-.012,.086,.019,.016,0,0,-.11)
    }
    for (let i=0; i<2; i++) {
      const y=.086+.152*i, c=i ? 0x60ada5:0xc45858, r=i ? .38:-.091
      const xx = x-.805, zz = z-.221
      add(cube,pale,xx,y+.065,zz,.56,.109,.41,0,r,0)
      for (const h of [0,.122]) add(cube,c,xx,y+h,zz,.61,.032,.452,0,r,0)
      add(cube,c,xx-.283*Math.cos(r),y+.06,zz+.283*Math.sin(r),.058,.149,.451,0,r,0)
      if (i) add(cube,0xffdc91,xx,y+.142,zz,.277,.011,.128,0,r,0)
    }
    cup(x-.669,.053,z+.357,pale)
    add(rod,pale,x+.154,.088,z+.386,.278,.054,.278)
    for (let i=-1; i<=1; i++) {
      const xx=x+.142+i*.1, zz=z+.397
      add(bud,0xe4974a,xx,.147,zz+.065*i*i,.093,i?.07:.096,.13,0,-i*.419,0)
    }
  }
  picnic(3.53,2.81)
  for (const [x,z,r] of [
    [-5.14,4.03,.82],[-4.17,4.34,.619],[-2.08,4.53,.48],
    [1.62,4.49,.62],[2.56,4.51,.45],[5.44,4.05,.75],[6.08,3.38,.64],
    [6.18,2.35,.72],[6.18,1.21,.61],[6.23,-.39,.62],[5.87,-1.55,.52]
  ]) hedge(x,z,r)
  for (const [x,z,n] of [
    [-4.89,3.34,4],[-3.43,4.18,5],[-2.48,4.02,3],[.69,4.06,4],
    [4.48,4.18,4],[5.19,3.26,4],[5.8,1.81,4],[5.72,.74,4],[-2.53,-.73,4],
    [-.28,-.76,3],[1.92,.74,3],[-5.66,-.27,4],[2.89,-3.46,4]
  ]) flowers(x,z,n)
  finish(root)

  // The ducks share one little rig, bobbing just above the painted ripples.
  const drift = new THREE.Group()
  root.add(drift)
  const ripple = new THREE.TorusGeometry(1,.034,4,30)
  function duck(x,z,s,tint) {
    add(ripple,0xcdede0,x,-.068,z,.368*s,.241*s,.265*s,pi/2,0,0)
    add(ball,tint,x,.038,z,.248*s,.17*s,.192*s)
    add(bud,tint,x-.207*s,.117*s,z-.039*s,.092*s,.076*s,.081*s,0,0,-.71)
    add(ball,tint,x+.131*s,.254*s,z+.061*s,.159*s,.161*s,.166*s)
    add(bud,0xff8629,x+.254*s,.233*s,z+.178*s,.094*s,.039*s,.083*s,0,-.51,0)
    add(bud,0x583124,x+.144*s,.286*s,z+.218*s,.026*s,.028*s,.026*s)
    add(bud,0x583124,x+.279*s,.286*s,z+.047*s,.026*s,.028*s,.026*s)
    add(bud,0xffcb8a,x-.035*s,.05,z+.146*s,.131*s,.081*s,.065*s)
  }
  duck(.27,.061,.99,0xfffceb)
  duck(-.35,-.111,.673,0xffd752)
  finish(drift)

  const rain = new THREE.InstancedMesh(tiny,clay,42)
  rain.frustumCulled = false
  root.add(rain)
  drift.userData.animated=rain.userData.animated=true
  const flakes = Array.from({length:rain.count},(_,i) => {
    rain.setColorAt(i,color.set(pick([0xffbbca,0xff8799,0xffdce0])))
    return {
      x:(i%2 ? -4.67:4.84) + between(-1.65,1.48),
      z:(i%2 ? -2.22:-2.91) + between(-1.27,1.7),
      phase:random(), speed:between(.083,.159), size:between(.029,.064)
    }
  })
  function update(t) {
    drift.position.set(px+.14*Math.sin(t*.62), .127+.007*Math.sin(t*2),pz+.154*Math.cos(t*.604))
    drift.rotation.y = -.12+.28*Math.sin(t*.564)
    for (let i=0; i<flakes.length; i++) {
      const {x,z,phase,speed,size}=flakes[i]
      const a=(t*speed+phase)%1
      const r=size*Math.min(1,(1-a)*10,a*12)
      transform.scale.set(r,.312*r,.652*r)
      transform.rotation.set(t+i,t*.814,i+2*t)
      transform.position.set(x+.436*Math.cos(t+i),3.14*(1-a),z+2.031*a+.245*Math.cos(t*.75+i))
      transform.updateMatrix()
      rain.setMatrixAt(i,transform.matrix)
    }
    rain.instanceMatrix.needsUpdate=true
  }
  update(0)
  return {root,seats,obstacles,update}
}
