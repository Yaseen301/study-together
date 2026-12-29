import {planFor} from '../../library.js'
import {batch,group,pot,palm,lantern,dome} from './kit.js'
import {shell,signature,structure,rug} from './building.js'
import {seating,stack,electronics} from './furniture.js'
import {gallery,vitrine,globe,terrace,pool,fountain} from './collection.js'

export function buildLibrary(id){
  const plan=planFor(id),root=group()
  shell(root,plan)
  for(const o of plan.fixtures){
    if(o.first!=null){
      seating(root,o)
      continue
    }
    const g=group(root,o.x,0,o.z)
    switch(o.kind){
      case 'signature': signature(g);break
      case 'rug':rug(g,o);break
      case 'plant':pot(g,0,0,0,o.large?1.22:.82,true);break
      case 'palm':palm(g,0,0);break
      case 'lantern':lantern(g,0,3.65,0,true);break
      case 'dome':dome(g,0,3.65,0,o.small);break
      case 'stack':stack(g,o);break
      case 'cart':case 'printer':case 'help':electronics(g,o);break
      case 'gallery':gallery(g);break
      case 'model':case 'display':vitrine(g,o);break
      case 'globe':globe(g);break
      case 'garden':terrace(g);break
      case 'pool':pool(g);break
      default:structure(g,o,plan)
    }
  }
  batch(root)
  const water=plan.fixtures.find(o=>o.kind==='pool')
  const update=water?fountain(root,water):undefined
  return {...plan,root,update,dispose(){root.children.forEach(m=>m.dispose())}}
}
