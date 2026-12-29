// Store contacts in car coordinates so dents stay on the same panel after
// a turn, a repaint or a trip to the garage. No changes to the collider.
export class Damage {
  constructor() {
    this.marks = [];
    this.revision = 0;
  }
  clear() {
    this.marks.length = 0;
    this.revision++;
  }
  impact(x,z,nx,nz,deltaV,slide) {
    if (deltaV < 1.15 && (deltaV < .32 || slide < 5)) return;
    const strength = Math.min(1,Math.max(0,deltaV-.85)/13);
    const scuff = Math.min(1, strength*1.6 + Math.min(slide,24)*.027*Math.min(1,deltaV));
    let closest = null, dist = Infinity;
    for (const mark of this.marks) {
      const d = (x-mark.x)**2 + (z-mark.z)**2;
      if (d<dist) { closest=mark; dist=d; }
    }
    if (dist>.38**2 && this.marks.length<20) {
      closest = {x,z,nx,nz,depth:0,scuff:0};
      this.marks.push(closest);
    }
    const depth=Math.min(1,closest.depth+strength), wear=Math.min(1,closest.scuff+scuff);
    if (depth===closest.depth && wear===closest.scuff) return;
    closest.depth=depth; closest.scuff=wear;
    this.revision++;
  }
}

// Rebuild only after a new impact. Use the original shape each time so
// adjoining panels stay together and a reset restores every vertex.
export function bodyDamage(geometry) {
  const { position,normal,aDent }=geometry.attributes;
  const original=position.array.slice(), normals=normal.array.slice();
  let revision=-1;
  return damage=>{
    if (revision===damage.revision) return;
    if (revision===-1 && !damage.marks.length) { revision=damage.revision; return; }
    revision=damage.revision;
    position.array.set(original); aDent.array.fill(0);
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
      if (y>1.3) continue;
      let dx=0, dz=0, amount=0;
      for(const m of damage.marks) {
        const d=(x-m.x)**2+(z-m.z)**2+1.25*(y-.58)**2;
        const f=1-d/(.54+.53*m.depth)**2;
        if(f<=0) continue;
        const dent=.31*m.depth*f*f;
        dx+=dent*m.nx; dz+=dent*m.nz;
        amount=Math.max(amount,f*m.scuff);
      }
      if (!amount) continue;
      const limit=Math.min(1,.32/(Math.hypot(dx,dz)+1e-6));
      dx*=limit; dz*=limit;
      const dy=Math.hypot(dx,dz)*(.16+.12*Math.sin(16*y+7*x+5*z));
      position.setXYZ(i,x+dx,y+dy,z+dz);
      aDent.setXYZW(i,dx,dy,dz,amount);
    }
    if (damage.marks.length) geometry.computeVertexNormals();
    for(let i=0;i<normal.count;i++) {
      const k=Math.min(1,aDent.getW(i)*3);
      for(let j=3*i;j<3*i+3;j++) normal.array[j]=normals[j]+(normal.array[j]-normals[j])*k;
    }
    position.needsUpdate=normal.needsUpdate=aDent.needsUpdate=true;
  };
}
