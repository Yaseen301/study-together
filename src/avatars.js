import * as THREE from 'three'

// The same IDs drive the wardrobe, network snapshots and 3D models.
const options = rows => rows.map(([id, label, color]) => ({ id, label, color: '#' + color }))
const wearable = rows => options([['none', 'None', 'f3e9da'], ...rows])
export const catalog = {
  species: options([
    ['polar', 'Snow bear', 'fffaff'], ['brown', 'Honey bear', 'c78750'],
    ['pink', 'Berry bear', 'ffafbd'], ['panda', 'Panda', '48404a'],
    ['whitecat', 'White cat', 'fcfcff'], ['graycat', 'Gray cat', 'a6a5b1'],
    ['ginger', 'Ginger cat', 'eea659'], ['cocoa', 'Cocoa bear', '965941'],
    ['mint', 'Mint bear', '9de3cb'], ['bunny', 'Bunny', 'fbe6de'],
  ]),
  hat: wearable([
    ['berry', 'Strawberry', 'fa5661'], ['sprout', 'Sprout', '98d454'],
    ['bow', 'Ribbon', 'ff7795'], ['daisy', 'Daisy clip', 'fff6ec'],
    ['sun', 'Sun hat', 'efb653'], ['cap', 'Ball cap', '549be7'],
    ['phones', 'Headphones', 'a08be2'], ['beret', 'Beret', 'b64b47'],
    ['frog', 'Frog bucket', '8ac578'], ['bee', 'Tiny bee', 'ffb630'],
    ['egg', 'Sunny egg', 'ffe694'], ['crown', 'Crown', 'ffcf4b'],
    ['beanie', 'Pom-pom', '7ea8e7'], ['witch', 'Star witch', '7655ab'],
    ['rose', 'Rosettes', 'ff7e72'], ['shroom', 'Toadstool', 'e9473e'],
    ['chef', 'Baker', 'fff9eb'], ['sailor', 'Sailor cap', '537099'],
  ]),
  glasses: wearable([
    ['round', 'Tortoise', '703f2b'], ['gold', 'Gold wire', 'de8d22'],
    ['square', 'Bookworm', '383044'], ['hearts', 'Sweetheart', 'fc4679'],
    ['red', 'Cherry', 'da2d35'], ['mint', 'Peppermint', '3caa91'],
    ['sun', 'Shades', '281f2c'], ['sky', 'Sky blue', '4798d4'],
    ['rose', 'Rose tint', 'c34273'], ['star', 'Starry', 'ffb229'],
  ]),
  outfit: wearable([
    ['rose', 'Rose dress', 'fc7693'], ['overalls', 'Overalls', '5b92c6'],
    ['sunny', 'Daisy dress', 'ffbf33'], ['lilac', 'Lilac dress', 'b492ea'],
    ['picnic', 'Picnic dress', 'ed4b46'], ['fairy', 'Fairy dress', '78cabb'],
    ['farm', 'Dungarees', '82ac6c'], ['latte', 'Café apron', 'a46d47'],
    ['frog', 'Frog hoodie', '85c966'], ['boba', 'Boba tee', 'e7b779'],
    ['cloud', 'Cloud hoodie', '6fb6ec'], ['cardigan', 'Cardigan', 'd26d43'],
    ['rain', 'Raincoat', 'ffca2d'], ['school', 'School vest', '4b5885'],
    ['navy', 'Mariner', '4467a0'], ['strawberry', 'Berry knit', 'f75e6c'],
    ['stripe', 'Candy stripes', 'fb979d'], ['midnight', 'Starry PJs', '7463b6'],
    ['tux', 'Tuxedo', '383541'], ['hearts', 'Love tee', 'fff8ea'],
    ['matcha', 'Matcha knit', '97c690'], ['lavender', 'Lavender', 'a993e1'],
  ]),
  scarf: wearable([
    ['cherry', 'Cherry', 'e83847'], ['cream', 'Oat milk', 'fff0c5'],
    ['pink', 'Blush', 'ff88aa'], ['blue', 'Bluebell', '5e99dc'],
    ['sage', 'Sage', '72b592'], ['lavender', 'Wisteria', 'a182dc'],
    ['honey', 'Honey', 'ffb531'], ['plaid', 'Peppermint', 'c5373e'],
    ['ocean', 'Ocean stripe', '37899d'], ['bow', 'Bow tie', 'd6394c'],
    ['silk', 'Silk bow', 'f999ad'], ['necktie', 'Necktie', '566291'],
  ]),
}

const PI = Math.PI
const W = '#fffcf7', ink = '#61382c', gold = '#ffbd48'
const sides = [-1, 1]
const mix = (a,b,t) => new THREE.Color(a).lerp(new THREE.Color(b),t)
function brightness(color) {
  const {r,g,b}=new THREE.Color(color)
  return .213*r + .715*g + .072*b
}
// Make secondary details readable even on a near-white or near-black dye.
function dyedItem(item,hex) {
  if(item.id==='none'||typeof hex!=='string'||!(/^[0-9a-f]{6}$/i.test(hex))) return item
  const color='#'+hex
  const level=brightness(color)
  return {
    ...item,color,dyed:true,
    trim:level>.61 ? mix(color,'#772f46',.82) : W,
    shade:level<.09 ? mix(color,W,.19) : mix(color,ink,.59),
    dark:level<.092,
  }
}
const balls = [[8, 5], [12, 8], [16, 12], [24, 16]].map(s => new THREE.SphereGeometry(1, ...s))
const dome = new THREE.SphereGeometry(1, 36, 26)
// A little fuller around the cheeks, narrowing up toward the forehead.
const dp = dome.attributes.position
for (let i = 0; i < dp.count; i++) {
  const x=dp.getX(i), y=dp.getY(i), z=dp.getZ(i)
  const a=1-.09*y, b=1-.06*y
  dp.setXYZ(i,x*a,y,z*b)
  // Use the analytic normal so the ink doesn't split along the UV seam.
  const nx=x/a, nz=z/b
  dome.attributes.normal.setXYZ(i,nx,y+.09*x*nx+.06*z*nz,nz)
}
dome.normalizeNormals()

// Paint strokes stay attached to the articulated body parts. A diffuse wash,
// a single soft-edged shade and a few paper flecks replace shiny highlights.
function gouache() {
  const material = new THREE.ShaderMaterial({
    uniforms:{cheekHeat:{value:0}},
    vertexColors:true,
    vertexShader:`
      attribute float brushWidth;
      varying vec3 pigment, surface, paper;
      varying float edgeWidth;
      void main() {
        pigment=color;
        surface=normalMatrix*normal;
        paper=position;
        edgeWidth=brushWidth;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float cheekHeat;
      varying vec3 pigment, surface, paper;
      varying float edgeWidth;
      float speck(vec3 v) {
        vec3 h=fract(v*.1031);
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      void main() {
        vec3 n=normalize(surface);
        float brightness=dot(pigment,vec3(.213,.715,.072));
        float grain=speck(floor(paper*183.))-.5;
        vec2 brush=vec2(paper.x+.39*paper.y-.22*paper.z,paper.y-.2*paper.x+.17*paper.z);
        float dry=sin(brush.y*72.+sin(brush.x*15.))*sin(brush.x*18.+brush.y*12.);
        float light=dot(n,vec3(-.29,.66,.69))+.04*dry+.03*grain;
        float shadow=1.-smoothstep(.035,.175,light);
        float edge=1.-smoothstep(.05,.32,n.z);
        float white=smoothstep(.68,.98,brightness);
        vec3 base=mix(pigment,vec3(1.,.84,.66),.17*smoothstep(.025,.30,brightness));
        base=mix(base,vec3(1.,.89,.78),.55*white);
        base*=1.+.025*grain+.019*dry;
        base*=vec3(.98,.97,.96)+light*.031;
        base*=1.-(shadow+.39*edge)*vec3(.105,.14,.15);
        base=mix(base,vec3(1.,.958,.837),.095*smoothstep(.88,.975,light)*smoothstep(.03,.4,brightness));
        // Two irregular, soft-edged dabs of blush and a pair of fine hatches.
        // Painted directly on the cheek mesh so they follow it in profile.
        if(edgeWidth>.31 && paper.z>.12){
          vec2 c=(vec2(abs(paper.x),paper.y)-vec2(.312,-.122))*vec2(11.9,17.4);
          c*=1.-.39*cheekHeat;
          c.y-=.18*c.x;
          float dab=length(c)+.06*dry+.09*grain;
          float blush=1.-smoothstep(.55,1.18,dab);
          base=mix(base,vec3(1.,.19,.20),blush*(.57+.085*grain+.04*dry+.31*cheekHeat));
          float hatch=length(vec2((abs(c.x-.13*c.y)-.16)*11.,c.y*2.65));
          base=mix(base,vec3(1.,.72,.61),.56*(1.-smoothstep(.55,1.35,hatch)));
        }
        // A little ink inside the silhouette keeps hands and collars distinct
        // when the outer hull dips behind a neighbouring shape.
        if(edgeWidth>0.) {
          float w=edgeWidth+.018*dry+.008*grain;
          if(edgeWidth>.31) w+=.076*(1.-smoothstep(-.33,-.16,paper.y));
          base=mix(vec3(.169,.07,.041),base,smoothstep(w-.067,w,n.z));
        }
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  // Draw a separate reverse hull. Moving the ink behind the painted shape in
  // camera space avoids thin speckled seams where a sleeve meets a paw.
  material.userData.stroke=new THREE.ShaderMaterial({
    side:THREE.BackSide,
    vertexShader:`
      attribute float width;
      varying float pressure;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*normal);
        v.xy+=n.xy*width;
        v.z-=width*.85;
        pressure=width;
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader:`
      varying float pressure;
      void main(){
        gl_FragColor=vec4(vec3(.169,.070,.041)*(1.13-pressure*3.6),1.);
        #include <colorspace_fragment>
      }
    `,
  })
  return material
}

// Bake the fixed parts of each joint into a single indexed, vertex-coloured mesh.
// A second, inverted shell traces only the large shapes, keeping tiny details clear.
function pieces(material) {
  const parts = []
  let vertices = 0, indices = 0
  function space(base) {
    function trans(x, y, z, rx, ry, rz, sx, sy, sz) {
      return new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(sx, sy, sz),
      ).premultiply(base)
    }
    function put(g, color, mat = base, contour = false, inner = false) {
      parts.push([g, new THREE.Color(color), mat, contour, inner])
      vertices += g.attributes.position.count
      indices += g.index.count
    }
    return {
      local(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
        return space(trans(x, y, z, rx, ry, rz, s, s, s))
      },
      ball(c, x, y, z, a, b = a, d = a, rx = 0, ry = 0, rz = 0, geo) {
        const scale = Math.hypot(base.elements[0],base.elements[1],base.elements[2])
        const size = Math.max(a, b, d) * scale
        const sphere = balls[size < .041 ? 0 : size < .09 ? 1 : size < .265 ? 2 : 3]
        const contour = size > .091 && (Math.min(a,b,d)*scale > .04 || size > .31)
        // Flat shapes such as brims need only an outer stroke. A grazing
        // view would otherwise fill the broad top face with dark ink.
        const inner = Math.min(a,b,d) > .24*Math.max(a,b,d)
        put(geo ?? sphere, c, trans(x, y, z, rx, ry, rz, a, b, d), contour, inner)
      },
      loft(c, profile, depth = 1) {
        const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 32)
        const height = profile.at(-1)[1] - profile[0][1]
        put(g.scale(1, 1, depth), c, base, depth > .6 && profile[0][0] > .126 && height > .122)
      },
      line(c, r, pts, loop = false) {
        const path = new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(...v)), loop)
        const steps = pts.length > 10 ? pts.length : pts.length * 3
        put(new THREE.TubeGeometry(path, steps, r, 6, loop), c, base, r > .041)
      },
    }
  }
  function bake(parent, x = 0, y = 0, z = 0, shadeNeck = false) {
    const geometry = new THREE.BufferGeometry()
    const attr = key => {
      const data = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3)
      geometry.setAttribute(key, data)
      return data
    }
    const pos = attr('position'), norm = attr('normal'), col = attr('color')
    const brushWidth = new THREE.BufferAttribute(new Float32Array(vertices),1)
    geometry.setAttribute('brushWidth',brushWidth)
    const idx = new (vertices > 65535 ? Uint32Array : Uint16Array)(indices)
    const v = new THREE.Vector3(), n = new THREE.Matrix3()
    const rim = [], edges = [], widths = [], normals = []
    let j = 0, k = 0
    for (const [g, c, mat, contour, inner] of parts) {
      n.getNormalMatrix(mat)
      if(contour) {
        const offset = rim.length / 3
        for (let i=0; i<g.index.count; i++) edges.push(offset + g.index.getX(i))
      }
      for (let i = 0; i < g.index.count; i++) idx[k++] = j + g.index.getX(i)
      for (let i = 0; i < g.attributes.position.count; i++, j++) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(mat)
        pos.setXYZ(j, v.x, v.y, v.z)
        const shadow = shadeNeck ? .126 * THREE.MathUtils.smoothstep(v.y+y,.41,.732) : 0
        v.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(n)
        norm.setXYZ(j, v.x, v.y, v.z)
        if(contour) {
          const pointX=pos.getX(j),pointY=pos.getY(j),pointZ=pos.getZ(j)
          const d=pointX*15+pointY*11+pointZ*18
          const wobble=.097*Math.sin(1.1*d)+.083*Math.sin(3.6*d+pointY*19)
          const line = g===dome ? .036 : .031
          brushWidth.setX(j,g===dome ? .335 : inner ? .273 : 0)
          rim.push(pointX,pointY,pointZ)
          normals.push(v.x,v.y,v.z)
          widths.push(line*(1+wobble))
        }
        // Warm bounced light on the undersides, even in the small wardrobe preview.
        const shade = 1 - .067 * Math.max(0, -v.y) - shadow
        col.setXYZ(j, c.r * (.2 + .8 * shade), c.g * shade, c.b * shade * shade)
      }
    }
    geometry.setIndex(new THREE.BufferAttribute(idx, 1))
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    if (rim.length) {
      const stroke = new THREE.BufferGeometry()
      stroke.setAttribute('position',new THREE.Float32BufferAttribute(rim,3))
      stroke.setAttribute('width',new THREE.Float32BufferAttribute(widths,1))
      stroke.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3))
      stroke.setIndex(edges)
      mesh.add(new THREE.Mesh(stroke,material.userData.stroke))
    }
    parent.add(mesh)
    return mesh
  }
  return { ...space(new THREE.Matrix4()), bake }
}

function flower(p, c = W) {
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3
    p.ball(c, -.046 * Math.sin(a), .046 * Math.cos(a), 0, .028, .048, .023, 0, 0, a)
  }
  p.ball(gold, 0, 0, .022, .039, .039, .026)
}

function bow(p, c) {
  for (const s of sides) {
    p.ball(c, .079*s, 0, 0, .082, .054, .042, 0, 0, .38*s)
    p.ball(c, .081*s, -.021, -.004, .074, .043, .04, 0, 0, -.31*s)
  }
  p.ball(c, 0, 0, .03, .047, .048, .042)
}

function heart(p, c) {
  for (const s of sides) p.ball(c, .032*s, 0, 0, .052, .085, .031, 0, 0, -.63*s)
}

function star(p, c) {
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * PI / 5
    p.ball(c, -.038*Math.sin(a), .038*Math.cos(a), 0, .032, .063, .018, 0, 0, a)
  }
}

function foliage(p, color, second) {
  for (const s of sides) {
    p.ball(s > 0 ? second ?? '#72bf4c' : color ?? '#9bd74a', .085*s, .041, 0, .108, .05, .043, 0, .2*s, .44*s)
  }
}

function headwear(p, {id, color:c, dyed, shade, dark, trim=W}) {
  const band = (r, y, depth, color, width) => p.loft(color,
    [[r-.01,y], [r,y], [r,y+width], [r-.01,y+width]], depth)
  // A stitched edge makes the brim legible at the world camera's high angle.
  const brim = (q,r,y,depth) => q.line(ink,.013,Array.from({length:36},(_,i)=>{
    const a=i*PI/18
    return [r*Math.cos(a),y+.004*Math.sin(a*4),depth*Math.sin(a)]
  }),true)
  if (id === 'berry' || id === 'beret') {
    const b = p.local(.055, .405, .035, .01, .05, -.21)
    b.ball(c, 0, .022, 0, .442, .174, .406)
    b.loft(c, [[.35, -.102], [.378, -.1], [.39, -.05], [.35, -.047]], .96)
    brim(b,.38,-.094,.365)
    if (id === 'berry') {
      for (let i = 0; i < 6; i++) {
        b.local(0, .183, 0, 0, i * PI/3, 0).ball('#67a44a', 0, 0, .086, .063, .026, .116, .18)
      }
      b.ball('#407932', 0, .22, 0, .027, .062, .026, 0, 0, -.41)
      for (let i = 0; i < 18; i++) {
        const a = i * PI / 9
        const h = i%2 ? -.16 : .44
        const r = Math.cos(h)
        b.ball('#ffda77', .438*r*Math.sin(a), .022+.174*Math.sin(h), .403*r*Math.cos(a),
          .018, .028, .015, -.65*h, a)
      }
    } else b.ball(c, 0, .21, 0, .028, .05, .028, 0, 0, .15)
  } else if (id === 'sprout') {
    p.line(shade ?? '#5c9f3b', .021, [[0,.42,0],[-.018,.522,0],[.014,.59,0]])
    foliage(p.local(.014, .59, 0, -.23, 0, -.2, 1.18),dyed?c:undefined,shade)
  } else if (id === 'bow' || id === 'daisy') {
    const pin = p.local(.332, .289, .226, -.47, .6, -.48, 1.37)
    if (id === 'bow') bow(pin, c)
    else flower(pin,dyed?c:W)
  } else if (id === 'sun') {
    p.ball(c, 0, .326, 0, .636, .043, .591)
    p.loft(c, [[.39,.32],[.384,.49],[.35,.546],[.296,.566],[0,.566]], .94)
    band(.391,.36,.946,shade ?? '#de694f',.08)
    flower(p.local(.207,.398,.312,-.23,.51,.1,.88))
  } else if (id === 'cap' || id === 'sailor' || id === 'beanie') {
    const sailor = id === 'sailor', cap = id === 'cap'
    p.ball(sailor && !dyed ? W : c, 0, .308, 0, .467, .278, .427)
    band(.477, .232, .921, shade ?? (sailor ? c : cap ? '#457ec2' : '#99c4ff'), .088)
    brim(p,.477,.235,.439)
    if (cap) {
      p.ball(c,0,.24,.363,.38,.052,.25,.065)
      p.ball(shade ?? '#335f99',0,.586,0,.048,.027,.048)
      star(p.local(0,.41,.402,-.53,0,0,.83), trim)
    } else if (sailor) {
      p.ball('#eb5351',0,.59,0,.082,.062,.082)
      band(.482,.247,.921,W,.015)
    } else {
      p.ball(trim,0,.622,0,.113)
      for (let i=0; i<24; i++) {
        const a = i*PI/12
        p.ball(dyed ? c : '#aed4ff',.462*Math.sin(a),.275,.421*Math.cos(a),.017,.042,.017)
      }
    }
  } else if (id === 'frog') {
    p.loft(c, [[.45,.185],[.534,.192],[.54,.219],[.43,.341],[.387,.485],[.31,.534],[0,.534]], .92)
    for (const s of sides) {
      p.ball(c,.174*s,.5,.228,.115)
      p.ball(dark?W:ink,.174*s,.514,.331,.04,.048,.018)
      p.ball(dark?ink:W,.169*s,.53,.348,.012)
    }
    p.line(dark?W:ink,.013,[[-.052,.434,.366],[0,.408,.377],[.052,.434,.366]])
  } else if (id === 'phones') {
    p.line(c,.046,[[-.566,0,0],[-.51,.34,0],[-.32,.507,0],[0,.552,0],[.32,.507,0],[.51,.34,0],[.566,0,0]])
    for (const s of sides) {
      p.ball(shade ?? '#574871', .546*s, .026, 0, .088, .192, .179)
      p.ball(c, .593*s, .029, 0, .077, .165, .153)
      heart(p.local(.666*s,.025,0,0,s*PI/2,0,.91),trim)
    }
  } else if (id === 'egg') {
    p.ball(W, 0, .426, .07, .307, .055, .303, .114)
    p.ball(dyed?c:'#ffaf18', 0, .47, .099, .148, .117, .148)
    p.ball('#fff1be', -.058, .554, .165, .029, .014, .018)
  } else if (id === 'bee') {
    const b = p.local(.04,.551,.063,-.17,.66,.023)
    b.ball(c,0,0,0,.151,.141,.191)
    b.ball(dark?W:ink,0,0,-.059,.149,.137,.055)
    for (const s of sides) {
      b.ball(dark?W:ink, .062*s, .009, .17, .02)
      b.ball(W, .076*s, .157, -.023, .055,.095,.054,.21,0,-.59*s)
    }
  } else if (id === 'crown') {
    const b = p.local(.064,.42,0,0,.03,-.19)
    b.loft(c,[[.18,0],[.208,0],[.238,.097],[.16,.097]])
    for (let i=0; i<6; i++) {
      const spike = b.local(0,0,0,0,i*PI/3,0)
      spike.local(0,.087,.199,.19).loft(c, [[.091,0],[.017,.136],[0,.136]])
      spike.ball(c,0,.229,.225,.036)
      spike.ball(i%2 ? '#56b7ff' : '#fb5674',0,.064,.222,.035,.045,.022)
    }
  } else if (id === 'witch') {
    const b = p.local(-.067,.334,0,-.047,.045,.16)
    b.ball(c,0,0,0,.56,.047,.504)
    b.loft(c,[[.335,0],[.26,.193],[.113,.35],[.036,.469],[0,.491]])
    b.loft(shade ?? '#4f326d',[[.327,.048],[.289,.152],[.268,.15]])
    star(b.local(0,.114,.306,-.25,0,.1,1),gold)
  } else if (id === 'rose') {
    for(let i=-4; i<=4; i++) {
      const a = i*.35
      const b = p.local(Math.sin(a)*.46,.296,.377*Math.cos(a),-.4,a,0)
      foliage(b.local(0,-.017,0,-.33,0,.2,.83))
      flower(b.local(0,0,.03,-.21,0,.2,1.12),i%2?trim:c)
    }
  } else if (id === 'shroom') {
    const b = p.local(0,.287,0)
    b.ball('#ffdfb9',0,-.006,0,.575,.074,.531)
    b.loft(c,[[.567,-.01],[.591,.023],[.569,.125],[.473,.24],[.31,.351],[.18,.385],[0,.397]], .94)
    for (let i=0; i<12; i++) {
      const a=i*PI/6
      const y=i%2?.222:.09
      const r=i%2?.483:.575
      b.ball(trim,Math.sin(a)*r,y,Math.cos(a)*r*.94,.069,.069,.017,i%2?-.8:-.3,a)
    }
    b.ball(trim,.043,.394,0,.081,.016,.075)
  } else if (id === 'chef') {
    band(.386,.301,.96,shade ?? W,.19)
    for (let i=0;i<8;i++) {
      const a = i*PI/4
      p.ball(dyed?c:W,Math.sin(a)*.287,.529,Math.cos(a)*.277,.199,.185,.192)
    }
    p.ball(dyed?c:W,0,.555,0,.248,.179,.247)
  }
}

function eyewear(p, { id, color: c }) {
  if (id === 'none') return
  const bridge = id === 'star' ? .081 : .062
  p.line(c,.014,[[-bridge,-.026,.506],[0,-.003,.521],[bridge,-.026,.506]])
  for (const s of sides) {
    p.line(c,.014,[[.326*s,-.016,.414],[.525*s,0,.19],[.533*s,.016,-.068]])
    const f = p.local(.192*s,-.024,.47,0,s*.389,0)
    const points = []
    const square = id === 'square' || id === 'mint'
    const shade = id === 'sun' || id === 'rose'
    for (let i = 0; i < 36; i++) {
      const a = i * PI/18, x = Math.sin(a), y = Math.cos(a)
      const t = n => Math.sign(n)*Math.pow(Math.abs(n),.52)
      if (id === 'hearts') {
        const h = 13*y-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)
        points.push([x*x*x*.152,.01+.008*h,0])
      } else if (id === 'star') {
        const r = .122 + .028 * Math.cos(5*a)
        points.push([r*x,r*y,0])
      } else if (square) points.push([t(x)*.142,t(y)*.108,0])
      else points.push([.139*x,.127*y,0])
    }
    f.line(c,id === 'gold' ? .01 : shade ? .022 : .016,points,true)
    if (shade) {
      f.ball(id==='sun'?'#403445':'#da678b',0,0,.002,.144,.131,.032)
      f.line('#e7dfec',.011,[[-.081,.014,.028],[-.021,.081,.029]])
    }
  }
}

function makeFace(p, species, glasses, fur, limb) {
  const {id, dark} = species
  const cat = id.endsWith('cat') || id === 'ginger'
  const panda = id === 'panda', bunny = id === 'bunny'
  const stripe = species.shade ?? (id === 'ginger' ? '#ca7344' : '#78788e')
  const marks = id === 'graycat' || id === 'ginger'
  p.ball(fur,0,0,0,.555,.456,.472,0,0,0,dome)
  if (marks) {
    for (let i=-1; i<=1; i++) {
      const b = p.local(.104*i,.308+Math.abs(i)*.018,.336-Math.abs(i)*.046,-.82,.21*i)
      b.ball(stripe,0,0,0,.031,.126,.014)
    }
  }
  for (const s of sides) {
    if (cat) {
      // Rounded cones tucked into the head, with smaller inset peach triangles.
      const e = p.local(.321*s,.224,0,-.1,.4*s,-.32*s)
      e.loft(fur, [[.171,-.06],[.171,.041],[.078,.246],[.052,.287],[.026,.302],[0,.307]], .72)
      e.local(0,.022,.112,-.231).loft('#ffabad',
        [[.09,0],[.094,.038],[.03,.185],[0,.204]], .366)
      for(let i=0;i<=1;i++) {
        p.line(dark?'#ffe1ca':'#875553',.011,[[.366*s,-.114-.037*i,.35],[.48*s,-.106-.059*i,.29],[.56*s,-.083-.093*i,.237]])
      }
    } else if (bunny) {
      const b = p.local(.211*s,.491,-.054,.14,0,-.198*s)
      b.ball(fur,0,0,0,.131,.288,.107)
      b.ball('#ffb8bb',0,.002,.041,.083,.221,.08)
    } else {
      const b = p.local(.384*s,.327,.004,-.08,.35*s)
      b.ball(limb,0,0,0,.151,.16,.112)
      b.ball(panda ? '#755e63' : id === 'brown' ? '#ee966d' : '#ffb9b4',0,0,.049,.10,.109,.076)
      if (panda) {
        const patch = p.local(.213*s,-.034,.424,.023,.35*s,-.532*s)
        patch.ball(limb,0,0,0,.101,.142,.031)
      }
    }
  }
  p.ball(panda || cat ? W : '#fff0d8',0,-.113,.454,.135,.098,.039,.184)
  const nose = cat || id === 'pink' || bunny ? '#c76462' : ink
  for (const s of sides) p.ball(nose,.014*s,-.076,.509,.028,.034,.021,0,0,-.63*s)
  p.ball('#eac3af',-.013,-.067,.531,.01,.006,.004)
  p.line(ink,.009,[[0,-.092,.512],[0,-.124,.509]])
  for (const s of sides) {
    p.line(ink,.01,[[0,-.12,.508],[.024*s,-.142,.505],[.051*s,-.14,.497],[.071*s,-.119,.5]])
    p.ball(ink,.071*s,-.119,.5,.01)
  }
  eyewear(p, glasses)
}

function makeEyes(material, head, panda, lightRim) {
  const open = pieces(material), happy = pieces(material), sleep = pieces(material)
  for (const s of sides) {
    const x = s*.192, z = panda ? .459 : .448
    const b=open.local(x,0,z,0,.346*s,0)
    if (lightRim) b.ball('#fff5eb',0,0,.004,.066,.08,.021)
    b.ball('#402220',0,0,.015,.047,.052,.028)
    b.ball('#ffffff',-.013,.018,.04,.013,.013,.008)
    b.ball('#e3a487',.012,-.024,.038,.008,.007,.005)
    for (const [p,sign] of [[happy,1],[sleep,-1]]) {
      p.local(x,0,z+.012,0,.346*s,0).line(lightRim?W:ink,.014,
        [[-.048,-.017*sign,0],[0,.014*sign,0],[.048,-.017*sign,0]])
    }
  }
  return [open,happy,sleep].map(p => p.bake(head,0,-.024,0))
}

const dresses = new Set(['rose','sunny','lilac','picnic','fairy'])
const overalls = new Set(['overalls','farm','latte'])
function sleeve({id, color, trim=W}, fur) {
  if (id === 'none') return fur
  if (dresses.has(id) || overalls.has(id) || id === 'school') return trim
  return color
}

function clothes(p, {id, color:c, trim=W, shade}, fur, pandaStripe) {
  p.ball(fur,0,.453,0,.333,.35,.294)
  if (id === 'none') {
    if (pandaStripe) p.loft(pandaStripe,[[.326,.548],[.333,.554],[.293,.64],[.22,.714]],.898)
    else p.ball('#ffecd9',0,.406,.218,.186,.194,.094,.112)
    return
  }
  const upper = [[.315,.324],[.341,.41],[.346,.459],[.337,.55],[.3,.64],[.207,.733]]
  const high = dresses.has(id) || overalls.has(id)
  const shirt = high ? trim : c
  p.loft(shirt, [[.227,.285],...upper], .904)
  if (dresses.has(id)) {
    p.loft(c, [[.263,.166],[.391,.17],[.416,.192],[.419,.22],[.357,.385],[.349,.496],[.342,.545],[.291,.606]],.922)
    p.loft(trim,[[.408,.209],[.421,.22],[.413,.242],[.4,.246]],.93)
    p.loft(id==='picnic' ? shade ?? '#b32738' : trim,[[.344,.413],[.36,.426],[.357,.47],[.343,.481]],.938)
    bow(p.local(.039,.457,.347,0,0,-.115,.613),id==='sunny'?'#e66e35':'#ee5b75')
    for(let i=0; i<12; i++) {
      const a = i*PI/6
      const b = p.local(Math.sin(a)*.39,.305,Math.cos(a)*.36,-.32,a,0,.433)
      if (id === 'rose' || id === 'picnic') heart(b,trim)
      else if (id === 'lilac') star(b,trim)
      else flower(b,trim)
    }
  } else if (overalls.has(id)) {
    p.ball(c,0,.367,0,.36,.267,.329)
    for (const s of sides) {
      p.line(c,.04,[[.17*s,.441,.249],[.161*s,.573,.245],[.167*s,.692,.114],[.161*s,.708,-.051],[.163*s,.452,-.26]])
      p.ball(gold,.152*s,.528,.29,.034,.034,.025)
    }
    p.ball(c,0,.469,.261,.211,.109,.092)
    p.ball('#fff8e8',0,.373,.332,.096,.067,.02)
    heart(p.local(0,.375,.352,0,0,0,.487),'#f46065')
  } else if (id === 'rain' || id === 'cardigan' || id === 'school' || id === 'tux') {
    const dressy = id==='tux'||id==='school'
    if (dressy) {
      p.ball(trim,0,.61,.261,.115,.154,.029,-.51)
      bow(p.local(0,.593,.332,0,0,0,.56),id==='tux'?ink:'#b83043')
    }
    for(let i=0;i<3;i++) p.ball(dressy ? gold : trim,0,.514-.075*i,.311-i*i*.003,.024,.024,.017)
    if(id==='rain') p.loft(c,[[.23,.204],[.357,.217],[.338,.441]],.921)
  } else if (id === 'frog' || id === 'cloud') {
    p.ball(shade ?? (id==='frog'?'#b6e393':'#b4e0f6'),0,.409,.288,.15,.083,.035)
    for(const s of sides) {
      p.line(trim,.015,[[.084*s,.652,.23],[.068*s,.522,.31]])
      p.ball(trim,.068*s,.519,.313,.023)
    }
  } else if (id === 'navy' || id === 'stripe' || id === 'matcha' || id === 'lavender') {
    const stripe = (r,h,w) => p.loft(trim,[[r-.025,h],[r,h],[r+.006,h+w],[r-.022,h+w]],.911)
    stripe(.325,.339,.033)
    stripe(.348,.426,.04)
    stripe(.341,.517,.032)
  } else if (id === 'midnight') star(p.local(0,.456,.314,0,0,.27,1.16),gold)
  else if (id === 'hearts') heart(p.local(0,.445,.309,0,0,0,1.24),'#f45267')
  else if (id === 'strawberry') flower(p.local(0,.446,.31,0,0,0,1.23),trim)
  else if (id === 'boba') {
    p.local(0,.444,.316).loft(W,[[0,-.079],[.061,-.079],[.079,.066],[0,.066]],.34)
    p.line(ink,.012,[[0,.511,.314],[.025,.569,.298]])
    for(let i=-1;i<=1;i++) p.ball(ink,.031*i,.392,.337,.012)
  }
}

function wrap(p, {id, color:c, trim=W}) {
  if(id==='none') return
  if(id==='bow' || id==='silk') bow(p.local(0,.576,.326,0,0,0,.91), c)
  else if (id==='necktie') {
    p.local(0,.549,.326).loft(c,[[0,-.182],[.058,-.127],[.031,.012]],.34)
    p.ball(c,0,.58,.32,.053,.051,.025)
  } else {
    p.loft(c,[[.265,.562],[.346,.565],[.378,.601],[.381,.645],[.358,.693],[.299,.704]],.94)
    const end = p.local(.145,.607,.31,-.075,.18,.25)
    end.ball(c,0,-.113,0,.082,.178,.057)
    end.ball(c,0,0,.008,.092,.081,.068)
    for (let i=-2; i<=2; i++) end.ball(c,.027*i,-.279,0,.014,.038,.027)
    if(id==='plaid'||id==='ocean') {
      p.loft(trim,[[.378,.608],[.385,.61],[.385,.644],[.377,.649]],.942)
      end.ball(trim,0,-.149,0,.083,.017,.06)
      end.ball(trim,0,-.215,0,.073,.013,.052)
    }
  }
}

export function makeAvatar(look = {}) {
  const pick = key => catalog[key].find(opt => opt.id === look[key]) ?? catalog[key][0]
  const species = dyedItem(pick('species'),look.furColor)
  const outfit = dyedItem(pick('outfit'),look.outfitColor)
  const hat = dyedItem(pick('hat'),look.hatColor)
  const scarf = dyedItem(pick('scarf'),look.scarfColor)
  const panda = species.id === 'panda', bunny = species.id === 'bunny'
  const cat = species.id.endsWith('cat') || species.id === 'ginger'
  const fur = panda && !species.dyed ? W : species.color
  const limb = panda ? (species.dark ? '#e7dad4' : '#48404a') : fur
  const trim = sleeve(outfit,limb)
  const root = new THREE.Group()
  const material = gouache()
  const frame = pieces(material)
  clothes(frame,outfit,fur,panda && limb)
  wrap(frame,scarf)
  if (!cat) frame.ball(fur,0,.324,-.286,bunny?.133:.095)
  const body = frame.bake(root,0,0,0,true)

  const face = pieces(material)
  makeFace(face,species,pick('glasses'),fur,limb)
  headwear(face,hat)
  const head = face.bake(body,0,1.13,0)
  const [eyes,grin,closed] = makeEyes(material,head,panda,panda ? !species.dark : species.dark)
  const arms = [],feet = [], palms = []
  for (const s of sides) {
    const foot = pieces(material)
    foot.ball(limb,0,-.124,.048,.146,.159,.17)
    foot.ball(limb,0,-.171,.116,.145,.112,.119)
    foot.ball('#fca599',0,-.268,.111,.072,.016,.057)
    for (let i=-1;i<=1;i++) foot.ball('#fca599',.047*i,-.255,.17,.019,.014,.021)
    feet.push(foot.bake(body,.154*s,.282,0))

    const arm = pieces(material)
    arm.ball(limb,0,-.172,0,.118,.242,.121)
    if(outfit.id!=='none') {
      arm.ball(trim,0,-.094,0,.127,.162,.129)
      if(dresses.has(outfit.id)) arm.ball(trim,0,-.069,0,.147,.133,.146)
    }
    arms.push(arm.bake(body,.293*s,.598,.025,true))
    const palm = pieces(material)
    palm.ball(limb,0,0,0,.138,.152,.092)
    palm.ball('#ff9795',0,-.035,.087,.071,.054,.018)
    for (let i=-1;i<=1;i++) palm.ball('#ff9795',.061*i,.067-.021*i*i,.08,.022,.031,.015)
    palms.push(palm.bake(body))
  }

  let tail
  if(cat) {
    const tuft = pieces(material)
    const points = [[0,0,0],[.078,.043,-.129],[.153,.185,-.179],[.254,.293,-.141],[.359,.28,-.116]]
    tuft.line(limb,.067,points)
    tuft.ball(W,...points[4],.07)
    tail=tuft.bake(body,0,.313,-.202)
  }

  const down = new THREE.Vector3(0,-1,0), direction = new THREE.Vector3()
  const paw = new THREE.Quaternion()
  let first = true, step = 0, seat = 0, work = 0, phase = 0
  const seed = .4 + Math.random()*2.75
  function update(t, dt, state = {}) {
    const {walking, seated, studying, emote, elapsed = 0} = state
    const k = first ? 1 : 1 - Math.exp(-Math.max(0,dt) * 15)
    first = false
    const wave = emote==='wave', dance = emote==='dance'
    const cheer = emote==='cheer', hug = emote==='hug', love = emote==='heart'
    const kiss = emote==='kiss', cuddle = emote==='snuggle', blush = emote==='blush'
    const five = emote==='highfive', spin = emote==='spin', giggle = emote==='giggle'
    const press = THREE.MathUtils.smoothstep(elapsed,.42,.98)*(1-THREE.MathUtils.smoothstep(elapsed,1.8,2.48))
    const laugh = giggle ? Math.sin(elapsed*19) : 0
    const turn = spin ? THREE.MathUtils.smoothstep(elapsed,.18,2.54) : 0
    const warmth = (blush || kiss || cuddle) ? .55 + .45*press : 0
    material.uniforms.cheekHeat.value += (warmth-material.uniforms.cheekHeat.value)*k
    const asleep = emote==='sleep'
    const paws = emote==='paws', think = emote==='think', shy = emote==='shy'
    step += ((walking && !seated ? 1 : 0) - step) * k
    seat += ((seated ? 1 : 0) - seat) * k
    work += ((studying && !emote ? 1 : 0) - work) * k
    phase += dt * 11.5
    const swing = Math.sin(phase) * step
    const beat = Math.sin(elapsed*8), sway = Math.sin(t*2.81+seed)
    const bounce = (cheer || dance || spin) ? Math.max(0,beat) * (seated ? .04 : .155)
      : five ? Math.max(0,1-Math.abs(elapsed-1.03)*3.4)*(seated ? .025 : .103) : .022*laugh
    root.rotation.y = seated ? .39*Math.sin(turn*PI*2) : turn*PI*4
    body.position.y = -.104*seat + Math.abs(swing)*.054 + bounce
    body.position.z = .051*work
    body.rotation.x = .083*work + .039*laugh
    body.rotation.z += ((dance ? .119*beat : blush ? .079*beat : .048*swing) - body.rotation.z)*k
    body.rotation.y += ((dance ? .339*beat : -.078*swing) - body.rotation.y)*k
    head.position.y = 1.13 + sway*.009 - .016*work
    const tiltUp = state.portrait||emote==='portrait' ? -.215 : -.485
    const pitch = tiltUp + (kiss ? (state.paired ? .12 : -.137)*press : blush ? .215 : giggle ? .095*laugh
      : asleep ? .286 : think ? -.138 : shy ? .132 : work*.101 + (hug ? .115 : 0))
    const yaw = wave||dance ? .163*beat : think ? .228 : blush ? .25*Math.sin(elapsed*4) : .048*sway
    const tilt = cuddle ? .29 + .098*Math.sin(elapsed*5) : kiss ? -.16*press : giggle ? .143*beat
      : think ? -.241 : shy||asleep ? .217 : love||hug ? .155 : wave ? -.111 : .021*sway
    head.rotation.x += (pitch - .019*sway + .016*Math.cos(phase*2)*work - head.rotation.x)*k
    head.rotation.y += (yaw - head.rotation.y)*k
    head.rotation.z += (tilt - head.rotation.z)*k
    if(tail) tail.rotation.y = .426*sway + .26*swing
    const blink = (t+seed)%3.7
    eyes.scale.y = emote ? 1 : Math.max(.025,Math.min(1,Math.abs(blink-.1)*11))
    closed.visible = asleep || hug || cuddle || (kiss && press>.35)
    grin.visible = cheer || love || dance || shy || five || spin || giggle || blush
    eyes.visible = !grin.visible && !closed.visible
    for(let i=0;i<2;i++) {
      const s = sides[i]
      const foot = feet[i]
      foot.rotation.x = swing*.62*s - seat*1.07
      foot.rotation.y = .155*s
      foot.position.z = seat*.035
      let x = .167*s, y = -1, z = .114 + .638*s*swing + .651*seat
      let reach = 1, lift = 0, lean = 0
      const raised = (wave && s===-1) || (five && s===(state.reply ? 1 : -1))
      palms[i].visible = paws || raised
      if (five && raised) {
        x = s*(.87-.66*press)
        y = 1.23-.54*press
        z = .51+.54*press
        reach = 1.26+.24*press
        lean = .158
        lift = .084
      } else if (kiss && !state.paired) {
        // Bring both paws to the muzzle, then send the kiss outwards.
        x = s*(-.48+.98*press)
        y = 1.03-.95*press
        z = 1
        reach = 1.49-.18*press
        lean = .176
        lift = .099
      } else if (blush || giggle) {
        x = (blush ? .078 : -.42)*s
        y = .84+.18*laugh
        z = 1
        reach = 1.4
        lean = .165
        lift = .085
      } else if (spin) {
        x = s
        y = .26*beat
        z = .28
      } else if (paws) {
        x = .137*s
        y = .681 + .035*beat
        z = 1
        lean = .175
        lift = .047
        reach = 1.228
      } else if (shy || (think && s < 0)) {
        x = (shy ? -.461 : -.531)*s
        y = shy ? .849 + s*.102 : .737
        z = 1
        reach = shy ? 1.43 : 1.31
        lean = shy ? .18 : .123
        lift = shy ? .055 : .013
      } else if (think || asleep) {
        x = -.616*s
        y = asleep ? .163 : -.561
        z = 1
        lean = .088
      } else if (hug || kiss || cuddle) {
        x = -.423*s
        y = .157
        z = 1
      } else if (love) {
        x = -.604*s
        y = -.061
        z = .84
      } else if (raised || cheer || dance) {
        x = (wave ? .979 + .273*Math.sin(elapsed*14) : 1)*s
        y = wave ? 1.081 + .274*Math.sin(elapsed*14) : dance ? .138+.644*s*beat : .552
        z = wave ? .597 : .398
        reach = wave ? 1.199 : 1
        lean = wave ? .127 : 0
        lift = wave ? .072 : 0
      } else if (studying && !emote) {
        // Solve for the grip on the pencil or the alternating keys in station.js.
        // The shoulder is at (.293*s, .965, .187) in the leaning pose.
        const taps = Math.sin(t*12.55 + PI*i)
        if (studying === 'notebook' && s < 0) {
          x = .015 + .116*taps
          z = .476 - .087*Math.floor(t%3)
          y = .092 + .083*z
        } else if (studying === 'notebook') {
          x = -.075
          z = .386
          y = .106
        } else {
          x = -.129*s + .029*taps
          z = .515 + .021*taps
          y = .107 + .039*taps
        }
        reach = Math.hypot(x,y,z)/.345
      }
      const speed = studying ? Math.min(1,k*3.3) : k
      arms[i].scale.y += (reach-arms[i].scale.y)*speed
      arms[i].position.y += (.598+lift-arms[i].position.y)*k
      arms[i].position.z += (.025+.062*work+lean-arms[i].position.z)*k
      direction.set(x,y,z).normalize()
      paw.setFromUnitVectors(down,direction)
      arms[i].quaternion.slerp(paw,speed)
      if(palms[i].visible) {
        palms[i].position.set(0,-.332*arms[i].scale.y,0)
          .applyQuaternion(arms[i].quaternion).add(arms[i].position)
        palms[i].position.z += .04
        palms[i].rotation.set(-.289,.093*s,raised ? .44 + .322*Math.sin(elapsed*14) : -.297*s)
      }
    }
  }
  function dispose() {
    body.traverse(obj => obj.geometry?.dispose())
    material.userData.stroke.dispose()
    material.dispose()
    root.removeFromParent()
  }
  update(0,0)
  first = true
  return {root, update, dispose}
}


