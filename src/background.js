import * as T from 'three'
import {paintPass} from './paint'

// With an orthographic lens, panning translates all scenery by the same
// screen-space offset. Cache a border around the view and scroll its color
// and depth together. Layer 1 holds scenery, layer 0 holds moving parts.
export function makeBackground(display,scene,camera){
  const target=new T.WebGLRenderTarget(1,1,{
    samples:Math.min(4,display.capabilities.maxSamples),
    depthTexture:new T.DepthTexture(1,1),
    minFilter:T.NearestFilter,magFilter:T.NearestFilter,
  })
  const wash=paintPass(target)
  const cached=new T.OrthographicCamera()
  const inverse=new T.Quaternion(),delta=new T.Vector3()
  const scroll=new T.Vector3(),crop=new T.Vector2(),paperOffset=new T.Vector2()
  let pad=0
  const sight=Array.from({length:8},()=>new T.Vector3())
  const radii=new T.Vector2()
  const material=new T.ShaderMaterial({
    uniforms:{colors:{value:wash.texture},depths:{value:target.depthTexture},
      sight:{value:sight},radii:{value:radii},count:{value:0},
      scroll:{value:scroll},crop:{value:crop}},
    vertexShader:`
      varying vec2 vCoord;
      void main(){ vCoord=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      varying vec2 vCoord;
      uniform sampler2D colors,depths;
      uniform int count;
      uniform vec3 sight[8];
      uniform vec2 radii,crop;
      uniform vec3 scroll;
      void main(){
        vec2 uv=(vCoord-.5)*crop+.5+scroll.xy;
        float d=texture2D(depths,uv).x;
        if(d<1.)d=clamp(d+scroll.z,0.,1.);
        vec4 paint=texture2D(colors,uv);
        // Make a small sightline through furniture in front of an avatar.
        // Leave the desk right under its paws in the normal depth order.
        for(int n=0;n<8;n++){
          if(n>=count)break;
          vec3 who=sight[n];
          vec2 q=(vCoord-who.xy)*radii;
          float r=dot(q,q);
          if(d<who.z-.010 && r<1.){
            paint.rgb=mix(paint.rgb,vec3(1.,.93,.71),.36*(1.-smoothstep(.28,1.,r)));
            if(r<.77)d=1.;
          }
        }
        gl_FragDepth=d;
        gl_FragColor=paint;
      }
    `
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  quad.renderOrder=-1000
  scene.add(quad)
  scene.children.filter(obj=>obj.isLight).forEach(obj=>obj.layers.enable(1))
  const size=new T.Vector2()
  let dirty=true,shadowsDirty=true
  function add(root){
    root.traverse(o=>o.layers.set(1))
    root.traverse(o=>{if(o.userData.animated)o.traverse(part=>part.layers.set(0))})
    scene.add(root)
    dirty=shadowsDirty=true
  }
  function keepVisible(point,scale){
    const count=material.uniforms.count
    if(count.value>=8||Math.abs(point.x)>1.2||Math.abs(point.y)>1.2)return
    sight[count.value++].copy(point).multiplyScalar(.5).addScalar(.5)
    radii.set(innerWidth/(scale*.94),innerHeight/(scale*1.33))
  }
  function render(){
    if(dirty){
      display.getDrawingBufferSize(size)
      // Bound multisample memory on high-DPI displays and mobile devices.
      const limit=display.capabilities.maxTextureSize
      pad=Math.max(0,Math.floor(Math.min(400,Math.min(size.x,size.y)*.28,
        (limit-Math.max(size.x,size.y))/2,
        (Math.sqrt((size.x-size.y)**2+4*4200000)-size.x-size.y)/4)))
      target.setSize(size.x+2*pad,size.y+2*pad)
      crop.set(size.x/target.width,size.y/target.height)
      paperOffset.set(-pad,-pad)
      inverse.copy(camera.quaternion).invert()
    }
    const sx=(camera.right-camera.left)/size.x,sy=(camera.top-camera.bottom)/size.y
    delta.subVectors(camera.position,cached.position).applyQuaternion(inverse)
    const x=delta.x/sx,y=delta.y/sy
    const edge=Math.max(0,pad-2)
    if(dirty||Math.abs(x)>edge||Math.abs(y)>edge){
      // Advance a little ahead of travel. Keep the original pixel grid
      // and brush texture registered across cache boundaries.
      const advance=v=>Math.round(v+(Math.abs(v)>edge?Math.sign(v)*pad*.55:0))
      const dx=dirty?0:advance(x),dy=dirty?0:advance(y)
      if(dirty||!pad)cached.copy(camera)
      else{
        cached.translateX(dx*sx)
        cached.translateY(dy*sy)
        cached.translateZ(delta.z)
        paperOffset.x+=dx
        paperOffset.y+=dy
      }
      cached.left=camera.left-pad*sx;cached.right=camera.right+pad*sx
      cached.top=camera.top+pad*sy;cached.bottom=camera.bottom-pad*sy
      cached.updateProjectionMatrix()
      cached.layers.set(1)
      display.shadowMap.needsUpdate=shadowsDirty
      display.setRenderTarget(target)
      display.render(scene,cached)
      wash.paintStatic(display,target.width,target.height,paperOffset)
      display.setRenderTarget(null)
      delta.subVectors(camera.position,cached.position).applyQuaternion(inverse)
      dirty=shadowsDirty=false
    }
    scroll.set(delta.x/(sx*target.width),delta.y/(sy*target.height),delta.z/(camera.far-camera.near))
    display.render(scene,camera)
    material.uniforms.count.value=0
  }
  display.shadowMap.autoUpdate=false
  display.domElement.addEventListener('webglcontextrestored',()=>{dirty=shadowsDirty=true})
  return {add,render,keepVisible,invalidate:()=>dirty=true}
}
