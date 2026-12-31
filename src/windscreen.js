import * as THREE from 'three';

// Both wipers, their linkage and the beads on the windscreen share one
// small mesh. Sizes are relative to screen height. The dashboard and
// A-pillars are nearer to the eye so they occlude the blades naturally.
export function windscreen() {
  const pos=[], data=[], indices=[];
  function quad(x0,y0,x1,y1,pivot,type) {
    const n=pos.length/3;
    for(const [x,y] of [[x0,y0],[x1,y0],[x0,y1],[x1,y1]]) {
      pos.push(x,y,0);
      data.push(pivot,type);
    }
    indices.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  let seed=298307;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<226;i++){
    const x=(rand()-.5)*1.74, y=rand()*.65-.14;
    if(Math.abs(x)>.78-.38*y) continue;
    // Negative type codes are drops. Each uses its own arrival time.
    quad(x,y,x,y,.002+rand()**3*.005,-rand());
  }
  for(const pivot of [-.56,.055]) {
    quad(.006,-.007,.373,.002,pivot,1);
    quad(.127,.003,.599,.015,pivot,1);
    quad(.137,.012,.59,.014,pivot,2);
    quad(.268,-.001,.475,.006,pivot,1);
    quad(.316,-.005,.404,.009,pivot,3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('info',new THREE.Float32BufferAttribute(data,2));
  geo.setIndex(indices);
  const mat=new THREE.ShaderMaterial({
    uniforms:{phase:{value:0},wet:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec2 info;
      uniform float phase,wet;
      varying vec2 uvDrop;
      varying float part,opacity;
      void main(){
        float sweep=.082+.746*(1.-cos(phase*6.2831853));
        vec2 point=position.xy;
        part=info.y;
        opacity=1.;
        uvDrop=vec2(0.);
        if(part<0.){
          // The rubber clears each bead on BOTH passes. Outside the swept
          // arcs the beads run down the glass until they evaporate.
          float age=fract(phase+part);
          point.y-=age*age*.045;
          float pivot=point.x<.055 ? -.56 : .055;
          vec2 offset=point-vec2(pivot,-.172);
          float angle=atan(offset.y,offset.x);
          if(length(offset)<.60 && angle>.082 && angle<1.574) {
            float pass=acos(clamp(1.-(angle-.082)/.746,-1.,1.))/6.2831853;
            float since=min(fract(phase-pass),fract(phase+pass));
            opacity=smoothstep(.0,.08,since-age);
          }
          opacity*=wet*smoothstep(0.,.05,age)*(1.-smoothstep(.75,1.,age));
          uvDrop=vec2(float(gl_VertexID%2),float((gl_VertexID/2)%2))*2.-1.;
          point+=uvDrop*info.x*vec2(1.,1.18);
        } else {
          float c=cos(sweep),s=sin(sweep);
          point=vec2(info.x,-.172)+mat2(c,s,-s,c)*point;
        }
        // The cockpit is attached to the camera. Use the same projection
        // and depth convention, preserving blade length as the FOV widens.
        gl_Position=projectionMatrix*vec4(point*2.7/projectionMatrix[1][1],-1.35,1.);
      }`,
    fragmentShader:`
      varying vec2 uvDrop;
      varying float part,opacity;
      void main(){
        if(part<0.){
          float r=length(uvDrop);
          float light=smoothstep(.09,.55,uvDrop.y-uvDrop.x*.53);
          float rim=smoothstep(.39,.73,r)*(1.-smoothstep(.73,1.,r));
          gl_FragColor=vec4(mix(vec3(.015,.026,.057),vec3(.88,.96,1.),light),opacity*(.085+.43*rim));
        } else {
          vec3 tone=part<1.5 ? vec3(.005,.007,.011) : part<2.5 ? vec3(.19,.21,.23) : vec3(.038,.042,.053);
          gl_FragColor=vec4(tone,1.);
        }
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geo,mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=6;
  mesh.visible=false;
  return {mesh,update(dt,rain,snow,speed) {
    const u=mat.uniforms;
    const sweeping=rain>0 || snow>0;
    if (sweeping || u.phase.value>0) {
      const rate=(snow ? .43 : .77)+Math.min(.4,speed*.012);
      const next=u.phase.value+dt*rate;
      u.phase.value=next>=1 && !sweeping ? 0 : next%1;
    }
    u.wet.value=rain;
    mesh.visible=sweeping || u.phase.value>0;
  }};
}
