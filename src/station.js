import { box, ball, group, cyl } from './models'

const clamp = n => Math.min(1,Math.max(0,n))
export function studyTool(type) {
  const root=group()
  const laptop=type==='laptop'
  const hinge=group(root,0,.058,laptop?.261:0)
  let pencil,lines=[]
  if(laptop){
    box(root,0,.03,0,.86,.052,.584,'#c4c1d3',.024)
    box(root,0,.058,-.171,.26,.009,.11,'#8b879c')
    for(let i=0;i<8;i++)for(let j=0;j<3;j++)
      box(root,(i-3.5)*.089,.066,j*.085-.032,.075,.016,.063,'#655b77',.008)
    box(hinge,0,.278,0,.862,.557,.057,'#9cb4bf',.027)
    box(hinge,0,.278,-.03,.793,.49,.014,'#bfe1df',.006)
    ball(hinge,0,.241,.033,.08,.067,.011,'#fff3d6')
    for(let i=-1;i<=1;i++) ball(hinge,i*.06,.326-.021*Math.abs(i),.035,.026,.034,.009,'#fff3d6')
  }else{
    box(root,.207,.027,0,.436,.048,.592,'#b37855')
    box(root,.207,.053,0,.397,.041,.56,'#fff4d5')
    box(hinge,-.207,-.033,0,.436,.04,.592,'#df7a71')
    box(hinge,-.207,0,0,.398,.038,.555,'#fff6dd')
    for(let i=0;i<6;i++){
      box(root,.207,.075,.215-i*.085,.304,.004,.012,'#9badbf',0)
      lines.push(box(hinge,-.209,.021,.21-i*.085,.282-i%2*.094,.004,.015,'#777794',0))
    }
    pencil=group(root)
    cyl(pencil,0,.175,0,.024,.024,.301,'#ffc34d',9)
    cyl(pencil,0,.343,0,.026,.026,.052,'#ff837e',9)
    cyl(pencil,0,.012,0,.026,.001,.056,'#66454e',9)
    pencil.rotation.z=.565
    pencil.rotation.x=-.535
  }
  function update(t,elapsed,bench=false) {
    const pop=clamp(elapsed*3.1), open=clamp((elapsed-.22)*1.6)
    root.position.y=(bench?.916:.865)+Math.sin(pop*Math.PI)*.137
    root.position.z=(bench?.6:.75)-(1-pop)*.366
    root.scale.setScalar((.001+pop*.999)*(bench?.86:1))
    if(laptop)hinge.rotation.x=-1.57+1.86*(1-(1-open)**3)
    else{
      hinge.rotation.z=-Math.PI*(1-open)
      pencil.visible=elapsed>.76
      pencil.position.set(-.21+.116*Math.sin(t*12.55),.098,-.025-.087*Math.floor(t%3))
      lines.forEach((line,i)=>{line.visible=elapsed>i+.76})
    }
  }
  return {root,update}
}


