import test from 'node:test'
import assert from 'node:assert/strict'
import { identity, initialLearning, subjects, totals, updateLearning } from '../learning.js'

const first = initialLearning().items[0]
const lesson = {subject:'English',grade:12,semester:1,title:'Unit for testing'}
const inventory = {...lesson,grade:11,required:true}
const send = (prev,action,data) => updateLearning(prev,{action, revision:prev?.revision??0,...data})

test('the historical reference has 54 unique items and independent checks',()=>{
  const {items} = initialLearning()
  assert.equal(items.length,54)
  assert.equal(new Set(items.map(identity)).size,54)
  assert.ok(items.every(row=>row.historical&&row.code&&row.title&&row.details&&!row.done))
  assert.deepEqual(subjects.map(name=>[1,2].map(s=>items.filter(row=>row.subject===name&&row.semester===s).length)),[
    [10,5],[15,6],[6,5],[7,0],[0,0],[0,0],[0,0],
  ])
  items[0].done=true
  assert.equal(initialLearning().items[0].done,false)
})

test('totals weight individual requirements, keeping Inventory and uncoded units separate',()=>{
  const list=[{...first,done:true},...initialLearning().items.slice(15,18),{...lesson,done:true},inventory]
  assert.deepEqual(totals(list),{done:1,total:4,remaining:3,percent:25})
  assert.equal(totals(list,'lo','Physics').percent,100)
  assert.equal(totals(list,'lo','Chemistry').percent,0)
  assert.equal(totals(list,'lo','Arabic').percent,null)
  assert.equal(totals(list,'unit').percent,100)
  assert.equal(totals(list,'inventory').total,1)
})

test('merges normalize duplicate codes, ignore partner checks and reject conflicting data atomically',()=>{
  const pair = [first,{...first,code:'ph.3.01',done:true}]
  const {learning} = send(null,'merge',{items:[...pair,inventory,lesson]})
  assert.equal(learning.items.length,3)
  assert.equal(learning.items[0].done,false)
  assert.equal(send(learning,'merge',{items:[{...first,title:'Other topic'}]}).ok,false)
  assert.equal(send(learning,'merge',{items:[{...first,semester:2}]}).ok,false)
  const checked=send(learning,'check',{index:0,done:true}).learning
  assert.equal(learning.items[0].done,false)
  assert.equal(send(checked,'merge',{items:pair}).learning.items[0].done,true)
  assert.equal(send(checked,'check',{index:0,done:false}).learning.items[0].done,false)
  assert.equal(send(checked,'remove',{index:0,revision:0}).ok,false)
  assert.equal(send(checked,'edit',{index:0,item:{...first,code:'Updated'}}).learning.items[0].done,false)
  assert.equal(send(checked,'remove',{index:0}).learning.items.length,2)
})

test('only explicitly required Inventory and valid, bounded, seven-subject rows are accepted',()=>{
  for (const change of [{subject:'Biology'},{subject:'Geology'},{subject:'Capstone'},{grade:13},{semester:0},{grade:12,required:false},{grade:11,required:false},{grade:10,required:'true'},{title:' '},{title:'A'.repeat(121)}]) {
    assert.equal(send(null,'merge',{items:[lesson,{...inventory,...change}]}).ok,false)
  }
  const tooBig = Array.from({length:200},(_,i)=>({...lesson,title:String(i),details:'a'.repeat(450)}))
  assert.equal(send(null,'merge',{items:tooBig}).ok,false)
  const saved=initialLearning()
  for (const data of [{index:0,done:1},{index:54,done:true},{index:-1,done:true},{index:'0',done:true}]) {
    assert.equal(send(saved,'check',data).ok,false)
  }
})

test('replacing a historical subject preserves other courses and avoids crediting renumbered topics',()=>{
  const saved=initialLearning()
  saved.items[0].done=saved.items[1].done=saved.items[15].done=true
  const {learning}=send(saved,'replaceHistorical',{items:[
    {...first,historical:false},
    {...saved.items[1],title:'Test change',historical:false},
    inventory,lesson,
  ]})
  assert.deepEqual(totals(learning.items,'lo','Physics'),{done:1,total:2,remaining:1,percent:50})
  assert.equal(totals(learning.items,'lo','Chemistry').done,1)
  assert.equal(totals(learning.items,'inventory').total,1)
  assert.equal(totals(learning.items,'unit').total,1)
  assert.equal(send(saved,'replaceHistorical',{items:[first]}).ok,false)
  assert.equal(send(saved,'replaceHistorical',{items:[lesson]}).ok,false)
})
