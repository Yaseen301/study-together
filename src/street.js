import * as T from 'three'
import { group, mesh, ball, box, cyl, tube, shade, glow, bake, texture } from './models'

const ivory='#fff3d5', white='#fffcf0', butter='#ffd467', honey='#ea9b3c'
const slate='#344552', iron='#304448', green='#32665a', mint='#82bf9e'
const brick='#bc6952', rose='#ea7882', cherry='#e64236', red='#b62b2c'
const oak='#a46843', maple='#dca06b', turf='#77ac59', lime='#a4ca67'
const sides=[-1,1]
const circle=Math.PI*2

function plaque(parent,x,y,z,w,h,text,bg,fg=ivory,size=.64) {
  const map=texture(512,Math.round(512*h/w),(ctx,W,H)=>{
    if(bg) {
      ctx.fillStyle=bg
      ctx.fillRect(0,0,W,H)
    }
    ctx.fillStyle=fg
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='bold '+Math.round(H*size)+'px Georgia, serif'
    ctx.fillText(text,W/2,H*.55,W*.93)
  })
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
    map,transparent:!bg,depthWrite:!!bg,
  }),x,y,z)
}

function paw(g,x,y,z,s,c) {
  ball(g,x,y-.084*s,z,.297*s,.236*s,.064*s,c)
  for(let i=-1;i<=1;i++) ball(g,x+.291*i*s,y+(.289-.087*Math.abs(i))*s,z,.11*s,.138*s,.062*s,c)
}

function planter(parent,x,z,w,y=0) {
  const g=group(parent,x,y,z)
  box(g,0,.202,0,w,.397,.495,oak)
  box(g,0,.391,0,w+.055,.091,.557,maple)
  box(g,0,.102,0,w+.047,.079,.516,maple)
  for(let i=0,n=Math.ceil(w/.28); i<n; i++) {
    const t=w*((i+.5)/n-.5)
    ball(g,t,.441,0,.257,.203+.053*Math.cos(7*i),.24,i%2?turf:lime)
    ball(g,t,.58+.083*Math.cos(i*3.19),.113,.109,.123,.102,[rose,butter,white,'#ff9c83'][i%4])
  }
}

function tree(parent,x,z,shadeColor) {
  const g=group(parent,x,0,z)
  shade(g,0,.019,0,2.3,1.58,.28)
  cyl(g,0,.114,0,.681,.631,.197,oak,14)
  cyl(g,0,.228,0,.716,.716,.115,maple,14)
  cyl(g,0,.289,0,.65,.65,.043,turf,14)
  cyl(g,0,1.094,0,.127,.226,1.715,oak,10)
  for(const s of sides)
    tube(g,[[0,.868,0],[.2*s,1.393,0],[.496*s,1.746,.072]],.099,oak)
  ball(g,0,2.26,0,1.04,1.009,.968,shadeColor)
  for(let i=0;i<11;i++) {
    const a=2.394*i
    const t=i/11, r=.669-.169*t
    const bx=Math.sin(a)*r, bz=Math.cos(a)*r
    ball(g,bx,1.868+1.026*t,bz,.544,.524,.468,[shadeColor,turf,lime][i%3])
    if(i%2===0) ball(g,bx*.997,2.201+1.026*t,bz+.289,.129,.067,.166,'#cde586')
  }
  for(let i=0;i<7;i++) {
    const a=i*circle/7
    ball(g,Math.sin(a)*.433,.344,Math.cos(a)*.433,.236,.183,.186,i%2?turf:lime)
  }
}

function lamp(parent,x,z) {
  const g=group(parent,x,0,z)
  const glass=new T.MeshBasicMaterial({color:'#fff3b3'})
  shade(g,0,.016,0,.894,.813)
  cyl(g,0,.149,0,.133,.214,.298,iron)
  cyl(g,0,1.166,0,.045,.078,1.878,iron,12)
  for(const y of [.33,.476,1.854,2.074]) cyl(g,0,y,0,.097,.097,.067,honey,12)
  cyl(g,0,2.08,0,.219,.103,.114,iron,4).rotation.y=.785
  cyl(g,0,2.328,0,.231,.182,.408,glass,4).rotation.y=.785
  for(const i of sides)for(const j of sides)
    box(g,i*.146,2.325,j*.146,.024,.431,.024,iron,0)
  cyl(g,0,2.598,0,.078,.326,.163,iron,4).rotation.y=.785
  ball(g,0,2.733,0,.066,.085,.066,honey)
  glow(g,0,2.337,.142,1.252)
}

function displays(g,kind) {
  if(kind===0) {
    for(let row=0;row<2;row++) {
      const y=.611+.657*row
      box(g,0,y,.135,2.536,.088,.299,oak)
      for(let i=0;i<14;i++) {
        const h=.349+.18*Math.abs(Math.cos(i*13+row))
        const x=-1.132+.174*i
        box(g,x,y+.041+h/2,.157,.153,h,.174,[rose,mint,slate,honey,brick,ivory][(i+row*3)%6],.013)
        box(g,x,y+.153,.248,.123,.029,.014,ivory,0)
      }
    }
  } else if(kind===1) {
    for(let i=-2;i<=2;i++) {
      const x=.476*i
      cyl(g,x,.826,.141,.197,.181,.228,ivory,12)
      cyl(g,x,.829,.141,.203,.198,.053,rose,12)
      ball(g,x,.988,.141,.106,.125,.1,cherry)
      ball(g,x,1.094,.141,.073,.04,.057,turf)
    }
    box(g,0,1.266,.111,2.478,.072,.34,maple)
    for(let i=-1;i<=1;i++) {
      ball(g,.721*i,1.455,.118,.298,.168,.163,honey)
      for(let j=-1;j<=1;j++) ball(g,.721*i+j*.119,1.579,.163,.036,.048,.076,ivory).rotation.y=.291
    }
  } else {
    for(let i=-2;i<=2;i++) {
      const c=[rose,butter,mint,ivory,rose][i+2]
      const x=i*.459
      cyl(g,x,.913,.108,.177,.131,.455,c,16)
      cyl(g,x,1.161,.108,.184,.184,.063,honey,16)
      ball(g,x,1.232,.108,.039,.037,.039,oak)
      box(g,x,.912,.276,.155,.1,.02,ivory,.008)
    }
    box(g,0,1.349,.111,2.478,.072,.34,maple)
    for(let i=-2;i<=2;i++) {
      cyl(g,.444*i,1.508,.162,.142,.102,.218,i%2?rose:mint,12)
      mesh(g,new T.TorusGeometry(.069,.018,5,10),ivory,.444*i+.127,1.529,.163)
    }
  }
}

function storefront(parent,k,x,wall,trim,accent,title) {
  const g=group(parent,x,0,-3.494)
  const width=4.334
  const mirror=k===1?-1:1
  const door=1.329*mirror, window=-.597*mirror
  box(g,0,1.603,-.714,width,3.206,1.471,wall,.071)
  box(g,0,.194,.057,width,.31,.125,trim)
  for(const i of sides) {
    box(g,i*2.058,1.458,.046,.213,2.919,.195,trim)
    box(g,i*2.058,.22,.091,.271,.403,.277,trim)
    box(g,i*2.058,2.596,.096,.286,.121,.268,accent)
  }
  // One recessed timber door and a deep, stocked display window.
  box(g,door,1.183,.078,1.138,2.33,.191,trim)
  box(g,door,1.526,.177,.812,1.189,.067,'#a6d4d2')
  box(g,door,1.526,.219,.851,.052,.05,ivory)
  box(g,door,1.526,.219,.052,1.202,.05,ivory)
  box(g,door,.497,.167,.829,.531,.066,accent)
  box(g,door,.497,.202,.72,.429,.029,trim)
  ball(g,door+.417*mirror,.87,.235,.076,.076,.062,honey)
  box(g,door,.057,.266,1.187,.114,.496,'#ead5b8')
  const display=group(g,window,0,0)
  box(display,0,1.445,.041,2.527,1.75,.071,'#ffddb0')
  displays(display,k)
  for(const dx of [-1.263,-.412,.412,1.263])
    box(display,dx,1.444,.307,.062,1.786,.071,trim,.011)
  box(display,0,1.932,.308,2.552,.078,.081,trim)
  box(display,0,.639,.19,2.706,.158,.473,trim)
  box(display,0,.721,.224,2.71,.084,.45,ivory)
  // Striped awnings, scalloped edges and gilded shop lettering.
  for(let i=-5;i<=5;i++) {
    const c=i%2===0?ivory:accent, t=i*.368
    box(g,t,2.433,.387,.379,.094,.917,c,.019).rotation.x=.425
    box(g,t,2.198,.779,.37,.151,.105,c,.016)
    ball(g,t,2.136,.779,.186,.157,.063,c)
  }
  box(g,0,2.995,.145,4.282,.672,.282,trim)
  for(const y of [2.688,3.313])box(g,0,y,.292,4.229,.035,.023,honey,0)
  plaque(g,0,2.989,.292,3.197,.551,title,null,ivory,.713)
  for(const s of sides) paw(g,s*1.828,2.965,.309,.349,butter)
  box(g,0,3.397,-.573,4.388,.181,1.968,ivory,.051)
  box(g,0,3.507,-.561,4.358,.144,1.954,trim,.048)
  // Inset roof with a low parapet and terracotta chimney pots.
  const tile=k===1?'#b3655e':'#728590'
  box(g,0,3.57,-.562,4.063,.039,1.597,tile)
  for(let i=-4;i<=4;i++)
    box(g,i*.458,3.605,-.562,.047,.053,1.59,tile,.017)
  if(k!==1) {
    box(g,mirror*1.167,3.739,-.861,.633,.325,.426,brick)
    box(g,mirror*1.167,3.908,-.861,.722,.099,.483,ivory)
    for(const s of sides) {
      const cx=mirror*1.167+s*.157
      cyl(g,cx,4.063,-.861,.124,.117,.251,brick,10)
      cyl(g,cx,4.178,-.861,.133,.132,.073,oak,10)
      cyl(g,cx,4.216,-.861,.09,.09,.017,slate,10)
    }
  } else {
    box(g,0,3.675,-.582,2.431,.164,1.096,'#834948')
    for(let i=-2;i<=2;i++) {
      box(g,.469*i,3.763,-.582,.428,.052,.974,'#a8d8e1',.012)
      box(g,.469*i-.071,3.792,-.582,.045,.009,.752,'#d8eeef',0).rotation.y=-.265
    }
  }
}

function table(parent,x,z) {
  const g=group(parent,x,0,z)
  shade(g,0,.022,0,4.11,2.076,.23)
  for(const s of sides) {
    const dx=.91*s
    cyl(g,dx,.068,0,.297,.436,.113,iron)
    cyl(g,dx,.432,0,.068,.069,.721,iron)
    cyl(g,dx,.693,0,.246,.081,.131,iron)
    cyl(g,dx,.746,0,.819,.815,.102,honey,36)
    cyl(g,dx,.815,0,.814,.819,.09,ivory,36)
    const cup=group(g,dx+.532*s,.863,.034,.32)
    cyl(cup,0,.018,0,.167,.161,.033,white)
    cyl(cup,0,.121,0,.124,.093,.181,s<0?rose:mint)
    cyl(cup,0,.212,0,.108,.105,.01,oak)
    mesh(cup,new T.TorusGeometry(.054,.019,6,13),ivory,.117,.135,0)
    const snack=group(g,dx-.16*s,.864,.348,.43*s)
    cyl(snack,0,.017,0,.22,.212,.032,white,16)
    if(s<0) {
      cyl(snack,0,.067,0,.144,.144,.068,maple,14)
      cyl(snack,0,.109,0,.139,.144,.028,rose,14)
      ball(snack,0,.154,0,.071,.057,.071,white)
      ball(snack,0,.208,0,.046,.049,.046,cherry)
    } else {
      for(let j=-1;j<=1;j++) {
        ball(snack,.088*j,.105-Math.abs(j)*.012,.016*Math.abs(j),.082,.061,.125,honey)
          .rotation.y=-.365*j
      }
    }
  }
}

function chair(parent,x,z) {
  const g=group(parent,x,0,z)
  shade(g,0,.021,0,1.381,1.189)
  for(const s of sides) {
    for(const k of sides)
      cyl(g,.239*s,.227,.25*k,.046,.045,.435,iron,8)
    cyl(g,s*.325,.791,-.332,.045,.043,.745,iron,8)
  }
  cyl(g,0,.369,0,.461,.458,.112,iron)
  cyl(g,0,.446,0,.437,.441,.073,'#f59473')
  box(g,0,1.032,-.367,.815,.297,.116,green,.058)
  paw(g,0,1.034,-.304,.27,ivory)
}

function wheels(g,wb,track,r) {
  for(const s of sides)for(const k of sides) {
    const x=wb*s
    cyl(g,x,r,track*k,r,r,.172,'#292933',20).rotation.x=Math.PI/2
    cyl(g,x,r,(track+.089)*k,r*.553,r*.61,.037,'#d2cec2',20).rotation.x=Math.PI/2
    cyl(g,x,r,(track+.111)*k,r*.23,r*.23,.021,slate,12).rotation.x=Math.PI/2
  }
}

function bus(parent,x,z) {
  const g=group(parent,x,0,z)
  shade(g,0,.011,0,4.99,2.096,.49)
  wheels(g,1.279,.633,.315)
  box(g,0,.307,0,3.619,.202,1.252,red,.091)
  box(g,0,1.162,0,3.939,1.736,1.363,cherry,.162)
  box(g,0,1.984,0,3.939,.282,1.371,'#f85845',.131)
  box(g,0,1.187,0,3.981,.184,1.394,ivory,.071)
  for(const s of sides) {
    const side=group(g,0,0,.663*s,s>0?0:Math.PI)
    for(let j=0;j<2;j++)for(let i=-2;i<=2;i++) {
      if(j===0&&i===2*s) continue
      const y=.849+.737*j, cx=.737*i
      box(side,cx,y,.016,.666,.537,.06,red,.029)
      box(side,cx,y,.039,.613,.457,.056,'#c0e3e8',.027)
      box(side,cx-.194,y,.071,.036,.368,.008,'#e6f6f7',0).rotation.z=-.259
    }
    for(const i of sides) {
      const t=s*(1.47+.148*i)
      box(side,t,.683,.024,.279,.806,.067,red)
      box(side,t,.84,.061,.197,.424,.035,slate)
    }
    paw(side,-1.702*s,1.187,.056,.181,red)
    plaque(side,0,1.186,.044,1.7,.168,'H O N E Y   L A N E',null,red,.817)
    box(g,.0,.527,s*.688,3.693,.042,.025,red,.01)
  }
  const front=group(g,1.952,0,0,Math.PI/2)
  for(const y of [.847,1.541])
    box(front,0,y,.012,1.129,.442,.062,'#afced4')
  box(front,0,.817,.05,.043,.495,.034,red)
  box(front,0,1.833,.036,1.137,.225,.077,iron)
  plaque(front,0,1.839,.077,1.066,.183,'24    Rose Hill',iron,butter,.834)
  box(front,0,.277,0,1.347,.155,.178,slate)
  box(front,0,.441,.044,.391,.138,.057,'#f3c242')
  for(const i of sides) {
    ball(front,.478*i,.474,.067,.11,.107,.054,white)
    ball(g,-1.912,.493,.548*i,.088,.104,.088,honey)
  }
  box(g,.061,2.114,0,1.228,.049,.746,'#e94231',.021)
  for(let i=-3;i<=3;i++)box(g,.143*i,2.146,0,.053,.022,.517,'#d53d35',.009)
  plaque(g,1.453,1.766,.738,.728,.175,'24   Rose Hill',iron,butter,.823)
}

function taxi(parent,x,z) {
  const g=group(parent,x,0,z,-.041)
  const black='#303340', glass='#b8d6d9'
  shade(g,0,.012,0,3.873,1.81,.39)
  box(g,0,.475,0,2.857,.646,1.271,black,.14)
  box(g,.234,.944,0,1.853,.927,1.193,black,.172)
  box(g,.234,1.365,0,1.837,.167,1.218,slate,.079)
  wheels(g,.924,.621,.274)
  for(const s of sides) {
    box(g,.22,.634,s*.634,1.969,.044,.029,ivory,.011)
    for(let i=-1;i<=1;i++) {
      box(g,.23+.521*i,1.039,.587*s,.462,.438,.066,glass)
      box(g,.111+.521*i,1.039,.622*s,.044,.351,.008,'#daeced',0).rotation.z=-.24
      box(g,.339+.521*i,.769,.646*s,.094,.021,.026,ivory,.009)
    }
    box(g,.24+.879*s,1.022,0,.103,.446,.96,glass)
    box(g,1.402*s,.283,0,.091,.127,1.196,'#d9d6c5')
    ball(g,-1.399,.589,.431*s,.073,.117,.108,butter)
    ball(g,1.399,.583,.431*s,.063,.126,.074,cherry)
  }
  box(g,-1.448,.539,0,.046,.349,.494,'#d3cfc2')
  for(let i=-2;i<=2;i++)box(g,-1.476,.539,.088*i,.022,.257,.037,iron,0)
  box(g,-.079,1.51,.174,.653,.217,.377,butter)
  plaque(g,-.079,1.509,.366,.57,.173,'TAXI',null,iron,.78)
}

function crossingLight(g,x) {
  const pole=group(g,x,0,4.617)
  shade(pole,0,.013,0,.761,.491,.265)
  cyl(pole,0,.112,0,.105,.177,.197,iron,12)
  for(let i=0;i<7;i++)
    cyl(pole,0,.248+i*.129,0,.059,.059,.13,i%2?white:iron,10)
  cyl(pole,0,1.081,0,.13,.084,.121,iron,12)
  ball(pole,0,1.239,0,.159,.159,.159,butter)
  glow(pole,0,1.338,.011,.533)
}

function postbox(parent,x,z) {
  const g=group(parent,x,0,z,.12)
  shade(g,0,.015,0,1.405,1.094)
  cyl(g,0,.139,0,.27,.315,.266,iron)
  cyl(g,0,.73,0,.263,.263,.99,cherry)
  cyl(g,0,1.213,0,.324,.317,.102,red)
  ball(g,0,1.258,0,.311,.118,.311,cherry)
  box(g,0,1.001,.265,.345,.079,.03,iron)
  box(g,0,.781,.26,.244,.23,.037,white)
  for(let i=0;i<3;i++)box(g,0,.731+i*.054,.282,.187,.017,.01,slate,0)
  paw(g,0,.47,.262,.217,butter)
}

function paving(g) {
  box(g,0,-.411,0,13.459,.79,10.166,'#b48670',.31)
  box(g,0,-.267,0,13.51,.285,10.219,'#d99870',.124)
  box(g,0,-.093,0,13.391,.139,10.13,'#cbb6a9',.059)
  const stones=['#ebdcd1','#f3e1cc','#eddbcc','#e3d3c6','#eadacb']
  function row(z,d,i) {
    let x=-6.676
    for(let j=0;x<6.658;j++) {
      const w=Math.min(6.677-x, j===0&&i%2===0?.667:1.335)
      box(g,x+w/2,-.043,z,w-.009,.086,d-.014,stones[(i*2+j*3)%5],.015)
      x+=w
    }
  }
  for(let i=0;i<10;i++) row(-4.681+.677*i,.677,i)
  row(4.717,.639,1)
  box(g,0,-.057,3.074,13.393,.097,2.643,'#8f98a4')
  for(const z of [1.793,4.367]) {
    box(g,0,-.028,z,13.409,.066,.151,'#ddcaba')
    box(g,0,-.004,z<3?z+.151:z-.151,13.351,.012,.034,butter,0)
  }
  for(let i=-7;i<=7;i++)if(Math.abs(i)>0)
    box(g,i*.899,-.003,3.073,.373,.013,.056,ivory,0)
  for(let i=0;i<7;i++)box(g,0,-.002,2.041+i*.344,1.387,.013,.219,white,0)
}

export function buildStreet() {
  const root=group()
  const seats=[-3.48,-1.66,1.66,3.48].map(x=>({x,z:-1.5,yaw:0}))
  const obstacles=[
    [0,-4.119,13.32,2.279],
    // Keep the narrow kerb between parked wheels and the world edge out of routing.
    [-3.579,3.213,4.104,1.686],[3.578,3.237,2.94,1.739],
    [5.396,.663,.577,.577],
  ]
  paving(root)
  storefront(root,0,-4.35,'#b5cdac','#35665a','#79b891','Bramble Books')
  storefront(root,1,0,'#ffcab5','#a94f5c','#e78386','Rose Bakery')
  storefront(root,2,4.35,'#ffdf9f','#456980','#85c6cd','Tea & Thyme')
  for(const s of sides) {
    const x=2.57*s
    table(root,x,-.436)
    tree(root,5.524*s,-1.551,s>0?lime:turf)
    lamp(root,6.171*s,.86)
    crossingLight(root,1.122*s)
    planter(root,5.3*s,4.694,2.334)
    obstacles.push([x,-.436,3.449,1.584],[5.524*s,-1.551,1.336,1.372],
      [6.171*s,.86,.413,.412],[5.3*s,4.694,2.338,.527],[1.122*s,4.617,.303,.304])
  }
  seats.forEach(({x,z})=>chair(root,x,z))
  postbox(root,5.396,.663)
  bus(root,-3.579,3.094)
  taxi(root,3.578,3.113)
  bake(root)
  return {root,seats,obstacles:obstacles.map(([x,z,w,d])=>({x,z,w,d}))}
}
