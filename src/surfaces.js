// One linear RGBA texel holds the tangent-space normal (XY), perceptual
// roughness and metalness. Layer numbers and UVs match the painted albedo.
import { LAYERS } from './layers.js';

export const MAP_SIZE = 128;
const profiles = {
  // relief, roughness, metallic fraction
  plain:[0,.8,0], motor:[.12,.285,.28], asphalt:[1.85,.78,0], cobble:[1.45,.58,0],
  setts:[1.65,.55,0], mosaic:[.86,.66,0], sand:[1.1,.84,0],
  grass:[1.2,.95,0], tiles:[1.25,.63,0], slate:[.92,.49,.05],
  copper:[.65,.46,.54], gold:[.43,.30,.93], metal:[.82,.38,.77],
  plaster:[.72,.87,0], quay:[1.32,.82,0], rustic:[1.16,.83,0],
  gothic:[1.23,.81,0], brick:[1.2,.79,0], tunnel:[.54,.48,.03],
  paint:[.38,.67,0], glass:[.08,.22,0], dark:[.3,.82,0],
  signs:[.08,.51,.1], details:[.07,.62,0], plaques:[.12,.34,.28],
  clock:[.32,.42,.49], wayfinding:[.08,.54,.08], chevron:[.12,.55,.04],
};
const masonry = [.67,.81,0];
const byte = v => Math.round(Math.max(0, Math.min(1,v))*255);

export function packSurface(data, layer, pixels, width) {
  const N=MAP_SIZE, name=LAYERS[layer], step=width/N;
  const [relief,rough,metal]=profiles[name] || masonry;
  const h=new Float32Array(N*N), glass=new Float32Array(N*N);
  // Recess glass panes instead of embossing their painted highlights.
  for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
    let light=0, pane=0;
    for(let j=0;j<step;j++) {
      let p=4*((width-1-y*step-j)*width+x*step);
      for(let i=0;i<step;i++,p+=4) {
        light+=pixels[p]*.25+pixels[p+1]*.6+pixels[p+2]*.15;
        pane+=Math.max(0,255-2*pixels[p+3]);
      }
    }
    const k=x+y*N, area=255*step*step;
    glass[k]=pane/area;
    h[k]=light/area*(1-glass[k])+.12*glass[k];
  }
  const wrap=N-1;
  for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
    const k=x+y*N, p=4*(layer*N*N+k);
    const left=h[y*N+((x-1)&wrap)], right=h[y*N+((x+1)&wrap)];
    const down=h[((y-1)&wrap)*N+x], up=h[((y+1)&wrap)*N+x];
    const grain=((x*461+y*157+x*y*313) & 255)/255-.5;
    const strength=relief*(1-glass[k]*.92);
    const dx=(left-right)*strength, dy=(down-up)*strength;
    const scale=.5/Math.sqrt(1+dx*dx+dy*dy);
    data[p]=byte(.5+scale*dx);
    data[p+1]=byte(.5+scale*dy);
    // Recesses collect dirt, raised edges catch the light.
    const wear=rough+.43*((left+right+up+down)*.25-h[k])+.08*grain*strength;
    data[p+2]=byte(Math.max(.23,wear)*(1-glass[k])+.19*glass[k]);
    data[p+3]=byte(metal*(1-glass[k]));
  }
}
