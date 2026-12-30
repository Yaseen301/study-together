import test from 'node:test'
import assert from 'node:assert/strict'
import {body,pack,command,step} from '../delivery.js'
import {collision,handle,preview,prizes,catalog,plants,obstacles} from '../harvest.js'
import {navigation} from '../src/walk.js'

function parcel(kind,x=0,z=0,yaw=0){
  return {...pack({id:kind,kind}),stored:false,x,z,yaw}
}

test('the delivery is rigid, falls when dropped, and coordination beats sprinting',()=>{
  const tree=parcel('plum'),m=body(),items=[tree]
  const people=new Map()
  for(const side of [-1,1]){
    const player={id:String(side),zone:'plot',...handle(tree,side)}
    people.set(player.id,{player})
    assert.ok(command(items,player,{op:'grab',id:tree.id,side},m).ok)
  }
  const advance=n=>{for(let i=0;i<n;i++)step(tree,items,people,m,1/60)}
  for(let i=0;i<60;i++){
    for(const {player} of people.values())player.z-=.05
    advance(1)
  }
  assert.ok(tree.balance>.95&&tree.y>.5&&tree.z< -2)
  people.get('1').player.z-=5
  advance(10)
  assert.ok(tree.balance<.6&&Math.abs(tree.tilt)>.03)
  advance(120)
  assert.deepEqual(tree.grabs,{})
  assert.equal(tree.y,0)
  assert.equal(items.length,1)
  assert.ok(command(items,people.get('1').player,{op:'reset',id:tree.id},m).ok)
  assert.equal(tree.stored,true)
})

test('a sofa collides broadside but turns and slides through a doorway',()=>{
  const gate={...parcel('gate'),placed:true}
  const couch=parcel('couch',0,1.5)
  const items=[gate,couch],m=body()
  const player={id:'a',zone:'plot',...handle(couch,1)}
  const members=new Map([['a',{player}]])
  const act=(op,data={})=>assert.ok(command(items,player,{op,id:couch.id,...data},m).ok)
  const advance=n=>{for(let i=0;i<n;i++)step(couch,items,members,m,1/60)}
  act('assist')
  act('grab',{side:1})
  player.z=-2
  advance(80)
  assert.ok(couch.z>.55)
  player.z=3
  advance(80)
  for(let i=0;i<6;i++)act('rotate',{delta:1})
  advance(100)
  assert.ok(Math.abs(couch.yaw-Math.PI/2)<.01)
  player.x=0
  advance(90)
  player.z=-5
  advance(175)
  assert.ok(couch.z< -2)
  assert.equal(collision(couch,items,true),'')
  const nav=navigation({obstacles:obstacles(items),seats:[]})
  assert.ok(nav.clear(0,0)&&!nav.clear(1.35,0))
})

test('build a snapped room around the foundation, reject stacking duplicates, furnish inside',()=>{
  const items=[]
  for(const piece of [parcel('slab',.1,-4.1),parcel('panel',0,-5.4),parcel('bay',1.48,-4,1.51),
    parcel('gate',0,-2.4),parcel('tiles',0,-4),parcel('carpet',0,-4),parcel('couch',0,-4.16)]){
    const placement=preview(piece,items)
    assert.ok(placement.valid,piece.kind+' '+placement.reason)
    if(piece.kind==='tiles')assert.equal(placement.y,2.4)
    items.push({...piece,...placement,placed:true})
    assert.equal(preview({...piece,id:'second'},items).valid,false)
  }
  assert.equal(preview(parcel('rose',.05,4),items).valid,false)
  assert.equal(preview(parcel('rose',5.714,1),items,false).x,5.714)
})
test('each achievement gives one plant and one kit part, all seven tiers can be discovered',()=>{
  const found=new Map(),pieces=new Set()
  for(let i=0;i<1000;i++){
    const [plant,part]=prizes(i,i/1000)
    assert.ok(plants.includes(plant)&&!plants.includes(part))
    const tier=catalog[plant].rarity
    found.set(tier,(found.get(tier)||0)+1)
    pieces.add(part)
  }
  assert.equal(found.size,7)
  assert.equal(pieces.size,Object.keys(catalog).length-plants.length)
  assert.deepEqual([...found.values()],[...found.values()].sort((a,b)=>b-a))
})
