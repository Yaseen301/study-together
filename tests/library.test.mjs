import assert from 'node:assert/strict'
import test from 'node:test'
import {floorIds,planFor,seatTitle,validLocation} from '../library.js'
import {navigation} from '../src/walk.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function connected(nav,from,dest,where){
  assert.ok(nav.clear(dest.x,dest.z),'Blocked destination at '+where)
  const walk=nav.path(from,dest)
  assert.ok(walk.length,'No route to '+where)
  assert.ok(distance(dest,walk.at(-1))<.19,'Inaccurate end of route for '+where)
  let last=from
  for(const step of walk){
    const n=Math.max(1,Math.ceil(distance(last,step)*16))
    for(let k=1;k<=n;k++){
      assert.ok(nav.clear(last.x+(step.x-last.x)*k/n,last.z+(step.z-last.z)*k/n),'Route crossed furniture at '+where)
    }
    last=step
  }
}

for(const id of floorIds)test(id+' has walkable routes to all landmarks, interactions and every named seat',()=>{
  const plan=planFor(id),nav=navigation(plan)
  const from=nav.nearest(...plan.start)
  assert.ok(nav.clear(...plan.start))
  assert.equal(new Set(plan.seats.map(p=>p.name)).size,plan.seats.length)
  for(const point of plan.landmarks)connected(nav,from,point,point.title)
  for(const a of plan.actions){
    const approach=nav.nearest(a.x,a.z)
    connected(nav,from,approach,a.title)
    assert.ok(distance(approach,a)<=a.r+1.55,'Out of interaction range at '+a.title)
    if(a.target)assert.ok(floorIds.includes(a.target))
  }
  for(const [i,s] of plan.seats.entries()){
    const seat=id+'-'+i
    assert.equal(s.pair,plan.seats[i^1].pair)
    assert.equal(seatTitle({zone:id,seat}),s.name)
    assert.ok(validLocation(id,s,seat))
    assert.ok(!validLocation(id,{...s,x:s.x-.5},seat))
    const stand=nav.nearest(s.x-Math.sin(s.yaw)*.79,s.z-Math.cos(s.yaw)*.76)
    connected(nav,from,stand,s.name)
    connected(nav,stand,from,s.name+' return')
  }
  assert.equal(validLocation(id,from,id+'-99'),false)
  assert.equal(validLocation(id,{x:22,z:1,yaw:0}),false)
  assert.equal(validLocation(id,{x:1,z:-15,yaw:0}),false)
})
test('the five library levels provide 98 study pairs in the same shared plan',()=>{
  assert.deepEqual(floorIds.map(id=>planFor(id).level),['G','P','1','2','3'])
  assert.equal(floorIds.reduce((total,id)=>total+planFor(id).seats.length,0),196)
})
