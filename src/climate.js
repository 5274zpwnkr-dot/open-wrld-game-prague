// One game minute per second. Keep civil time and weather independent of
// the renderer so handling, audio, sky and the garage use the same snapshot.
export const WEATHER = {
  clear: [0,0,0,0], cloudy: [.76,0,.07,0], rain: [.94,1,.21,0],
  fog: [.70,0,1,0], snow: [.86,0,.34,1]
};
const smooth = (lo,hi,x) => {
  const t = Math.max(0,Math.min(1,(x-lo)/(hi-lo)));
  return t*t*(3-2*t);
};
export const clockText = h => {
  const m = Math.floor(h*60+1e-6)%1440;
  return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
};
export class Climate {
  constructor({hour=12,cycle=true,weather='clear'}={}) {
    this.cycle = cycle !== false;
    this.setHour(hour);
    this.setWeather(weather);
  }
  setHour(h) {
    this.hour = Number.isFinite(h) && h>=0 && h<24 ? h : 12;
    this.update(0);
  }
  setWeather(mode) {
    this.weather = Object.hasOwn(WEATHER,mode) ? mode : 'clear';
    [this.cloud,this.wet,this.fog,this.snow] = WEATHER[this.weather];
    this.update(0);
  }
  update(dt) {
    if (this.cycle) this.hour = (this.hour+dt/60)%24;
    // Sunrise near 05:00 and sunset near 19:00, with long twilight.
    const noon = this.hour-12;
    const height = Math.cos(noon*Math.PI/14);
    this.day = smooth(-.25,.34,height);
    this.dusk = (1-smooth(.02,.51,Math.abs(height)))*smooth(-.23,-.03,height);
    this.lamps = 1-smooth(.04,.31,height);
    this.beams = Math.max(this.lamps,this.wet,this.snow,smooth(.15,.55,this.fog));
    this.direct = smooth(-.06,.32,height)*(1-this.cloud*.96);
    // Keep the baked noon occlusion aligned in the brightest part of the day.
    const az = (247+30*noon/7-135*smooth(.3,1,-noon/7))*Math.PI/180;
    const el = (height*61)*Math.PI/180;
    this.sx = Math.sin(az)*Math.cos(el);
    this.sy = Math.sin(el);
    this.sz = -Math.cos(az)*Math.cos(el);
  }
}
