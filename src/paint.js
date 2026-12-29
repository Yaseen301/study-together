import * as T from 'three'

// The paper and pigment are generated once. Large washes, a dry brush texture
// and grain are separate so changing resolution doesn't thicken all the ink.
function paper(){
  let seed=71021
  const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const size=512, pixels=new Uint8Array(size*size*4)
  function field(w,h) {
    const f=Float32Array.from({length:w*h},random)
    const mix=(a,b,t)=>a+(b-a)*(t*t*(3-2*t))
    return (x,y)=>{
      x*=w/size;y*=h/size
      const i=Math.floor(x),j=Math.floor(y),ii=(i+1)%w,jj=(j+1)%h
      return mix(mix(f[i+j*w],f[ii+j*w],x-i),mix(f[i+w*jj],f[ii+w*jj],x-i),y-j)
    }
  }
  const broad=field(12,13),pool=field(18,36),brush=field(36,142)
  const waveX=field(38,43),waveY=field(47,39),dry=field(153,107)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=4*(x+size*y)
    pixels[k]=255*(.75*waveX(x,y)+.25*dry(x,y))
    pixels[k+1]=255*(.73*waveY(x,y)+.27*brush(x,y))
    pixels[k+2]=255*(.45*broad(x,y)+.28*pool(x,y)+.27*brush(x,y))
    pixels[k+3]=255*random()
  }
  const tex=new T.DataTexture(pixels,size,size)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

export function paintPass(input){
  const output=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const texel=new T.Vector2()
  const material=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{paper:{value:paper()},colorMap:{value:input.texture},
      depthMap:{value:input.depthTexture},px:{value:texel},dpi:{value:1},origin:{value:new T.Vector2()}},
    vertexShader:`
      varying vec2 v;
      void main(){ v=uv;gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D paper,colorMap,depthMap;
      uniform vec2 px,origin;
      uniform float dpi;
      vec3 paint(vec2 uv){return sqrt(max(vec3(0.),texture2D(colorMap,uv).rgb));}
      float depth(vec2 uv){return 100.0*texture2D(depthMap,uv).x;}
      float detail(vec2 q, vec2 span, float d) {
        float a=depth(q-span), b=depth(q+span);
        // Cancel a constant slope. Fine creases stay lighter than silhouettes.
        return max(abs(a+b-2.*d),.42*abs(a-b));
      }
      void main(){
        vec2 pos=(gl_FragCoord.xy+origin)/dpi;
        vec4 fiber=texture2D(paper,pos/512.);
        vec4 brush=texture2D(paper,(vec2(pos.x+.15*pos.y,pos.y)*.72+21.)/512.);
        vec2 uv=v+px*dpi*((fiber.xy-.5)*1.98+(brush.xy-.5)*.92);
        vec2 r=px*dpi*(.93+fiber.b*.48);
        vec2 dx=vec2(r.x,0.),dy=vec2(0.,r.y);
        vec3 base=paint(uv);
        vec3 l=paint(uv-dx),h=paint(uv+dx),t=paint(uv+dy),b=paint(uv-dy);
        float d=depth(uv);
        float edge=max(detail(uv,dx,d),detail(uv,dy,d));
        float silhouette=smoothstep(.062,.29,edge);
        float contrast=max(length(l-h),length(t-b));
        float drawn=smoothstep(.145,.5,contrast);
        float stroke=max(silhouette,drawn*.68);
        vec3 pigment=mix(base,(l+h+t+b)*.25,.12);
        float light=dot(pigment,vec3(.26,.61,.13));
        // Opaque chalky color with broad, irregular patches of lighter paint.
        pigment=mix(vec3(light),pigment,.88);
        pigment=pigment*vec3(.91,.89,.865)+vec3(.092,.092,.103);
        pigment=mix(pigment,vec3(1.,.926,.81),.065);
        float wash=(fiber.b-.5)*.074+(brush.z-.5)*.054;
        wash+=smoothstep(.55,.6,brush.b)*.012;
        vec3 ink=vec3(.392,.237,.175)+.082*light+wash*.56;
        float coverage=clamp(stroke*(.85+.17*(fiber.x-.5)),0.,.96);
        vec3 rgb=mix(pigment+wash,ink,coverage);
        rgb+=(fiber.a-.5)*.037;
        gl_FragColor=vec4(rgb,1.);
      }
    `
  })
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  function paintStatic(display,w,h,origin){
    texel.set(1/w,1/h)
    material.uniforms.origin.value.copy(origin)
    material.uniforms.dpi.value=Math.max(.8,display.getPixelRatio())
    output.setSize(w,h)
    display.setRenderTarget(output)
    display.render(scene,camera)
  }
  return {paintStatic,texture:output.texture}
}

