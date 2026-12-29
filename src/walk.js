// Lay down the buffered footprints once. Route through the neighbouring cells
// with A* so crossing the whole library is practical even on a phone.
export function navigation({seats,obstacles,limits={x:6,z:4.25}}) {
  const solids=[...obstacles,...seats.map(({x,z})=>({x,z,w:.91,d:.82}))]
  const halfW=Math.floor(limits.x*4),halfD=Math.floor(limits.z*4)
  const width=halfW*2+1,height=halfD*2+1,size=width*height
  const grid=new Uint8Array(size)
  const point=i=>({x:(i%width-halfW)/4,z:(Math.floor(i/width)-halfD)/4})
  const clamp=(v,max)=>Math.max(-max,Math.min(max,v))
  const cell=(x,z)=>clamp(Math.round(z*4),halfD)*width+clamp(Math.round(x*4),halfW)+halfD*width+halfW
  const clear=(x,z)=>Math.abs(x)<=limits.x&&Math.abs(z)<=limits.z&&
    solids.every(b=>Math.abs(x-b.x)>b.w/2+.255||Math.abs(z-b.z)>b.d/2+.255)
  for(const b of solids){
    const x0=Math.max(0,Math.ceil((b.x-b.w/2-.255)*4)+halfW),x1=Math.min(width-1,Math.floor((b.x+b.w/2+.255)*4)+halfW)
    const z0=Math.max(0,Math.ceil((b.z-b.d/2-.255)*4)+halfD),z1=Math.min(height-1,Math.floor((b.z+b.d/2+.255)*4)+halfD)
    for(let z=z0;z<=z1;z++)grid.fill(1,z*width+x0,z*width+x1+1)
  }
  function closest(x,z) {
    const origin=cell(x,z)
    if(!grid[origin])return origin
    const col=origin%width,row=Math.floor(origin/width)
    let best=Infinity,at
    for(let r=1;r<Math.max(width,height);r++){
      for(let j=Math.max(0,row-r);j<=Math.min(height-1,row+r);j++){
        for(let i=Math.max(0,col-r);i<=Math.min(width-1,col+r);i++){
          if(Math.abs(j-row)<r&&Math.abs(i-col)<r)continue
          const k=j*width+i
          if(grid[k])continue
          const dist=(i-halfW-x*4)**2+(j-halfD-z*4)**2
          if(dist<best){best=dist;at=k}
        }
      }
      if(at!=null&&(r+.5)**2>best)return at
    }
    return at
  }
  const nearest=(x,z)=>point(closest(x,z))
  // Segment / expanded rectangle intersection. Check the entire line,
  // including corners that sampling at discrete intervals can miss.
  function visible(a,b) {
    if(!clear(b.x,b.z))return false
    const dx=b.x-a.x,dz=b.z-a.z
    for(const p of solids){
      const sx=p.w/2+.255,sz=p.d/2+.255
      if(!dx&&Math.abs(p.x-a.x)>sx||!dz&&Math.abs(p.z-a.z)>sz)continue
      const mx=dx?(p.x-a.x)/dx:0,mz=dz?(p.z-a.z)/dz:0
      const rx=dx?sx/Math.abs(dx):Infinity,rz=dz?sz/Math.abs(dz):Infinity
      if(Math.max(mx-rx,mz-rz,0)<=Math.min(mx+rx,mz+rz,1))return false
    }
    return true
  }
  const parent=new Int32Array(size),distance=new Float64Array(size)
  const done=new Uint8Array(size)
  function path(a,b) {
    if(visible(a,b))return [b]
    const start=closest(a.x,a.z),end=closest(b.x,b.z)
    const ex=end%width,ez=Math.floor(end/width)
    const heap=[]
    function insert(i,cost){
      distance[i]=cost
      const node={i,score:cost+Math.hypot(i%width-ex,Math.floor(i/width)-ez)}
      let n=heap.length
      while(n>0){
        const p=(n-1)>>1
        if(heap[p].score<=node.score)break
        heap[n]=heap[p];n=p
      }
      heap[n]=node
    }
    function pop(){
      const first=heap[0].i,last=heap.pop()
      if(heap.length){
        let k=0
        while(2*k+1<heap.length){
          let c=2*k+1
          if(c+1<heap.length&&heap[c+1].score<heap[c].score)c++
          if(heap[c].score>=last.score)break
          heap[k]=heap[c];k=c
        }
        heap[k]=last
      }
      return first
    }
    done.fill(0);distance.fill(Infinity)
    insert(start,0)
    while(heap.length){
      const cur=pop()
      if(done[cur])continue
      done[cur]=1
      if(cur===end)break
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        if(cur%width+i<0||cur%width+i>=width)continue
        const n=cur+j*width+i
        if(n<0||n>=size||done[n]||grid[n])continue
        if(i&&j&&(grid[cur+i]||grid[cur+j*width]))continue
        const cost=distance[cur]+(i&&j?Math.SQRT2:1)
        if(cost>=distance[n])continue
        parent[n]=cur
        insert(n,cost)
      }
    }
    if(!done[end])return []
    const result=[point(end)]
    for(let i=end;i!==start;i=parent[i]){
      if(!visible(point(parent[i]),result[0]))result.unshift(point(i))
    }
    if(!visible(a,result[0]))result.unshift(point(start))
    return result
  }
  return {clear,nearest,path}
}

