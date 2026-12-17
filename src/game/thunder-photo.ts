import { FB, rgb, type Spr } from '../core/fb';
import { ScaledSurface } from '../core/draw-surface';
import { drawText } from '../core/font';
import type { Race } from './race';

// Print the actual race frame, including paint, steering, brake lights and
// passing traffic. The crop is taken once, before the exposure and HUD.
function printPhoto(fb:FB,race:Race,d:1|2,kmh:number):Spr {
  const paper=new FB(80*d,61*d);
  const surface=new ScaledSurface(paper,d);
  paper.clear(rgb(0xfff4db));
  surface.frame(3,3,74,44,rgb(0xb7aa9c));
  const cx=Math.round(race.carScreenX()*d),bottom=Math.round((race.carScreenY()+6)*d);
  for(let y=0;y<42*d;y++){
    const row=(bottom-63*d+Math.floor(y*1.5))*fb.w;
    for(let x=0;x<72*d;x++){
      const pixel=fb.data[row+cx-54*d+Math.floor(x*1.5)];
      paper.data[(y+4*d)*paper.w+4*d+x]=pixel;
    }
  }
  // A tiny red camera stamp beside the speed printed on the wide margin.
  const red=rgb(0xb82830);
  surface.rect(6,50,12,8,red);
  surface.rect(9,48,5,2,red);
  surface.rect(10,52,4,4,rgb(0xfff4db));
  surface.rect(11,53,2,2,red);
  drawText(surface,kmh+' KM/H',47,50,red,{align:'center'});
  return {w:paper.w,h:paper.h,data:paper.data,density:d};
}

export class RadarPrint {
  private shot?: Race['radarPhoto'];
  private photo?: Spr;

  draw(fb:FB,race:Race,d:1|2):void {
    const shot=race.radarPhoto;
    const age=shot?race.runTime-shot.time:0;
    if(!shot||age>2.65||race.state!=='race'){
      this.shot=undefined;
      this.photo=undefined;
      return;
    }
    if(this.shot!==shot){
      this.shot=shot;
      this.photo=printPhoto(fb,race,d,shot.kmh);
    }
    if(age<.12){
      if(race.flash<.1)fb.rectA(0,0,fb.w,fb.h,rgb(0xffeddb),.22*(1-age/.12));
      return;
    }
    if(!this.photo)return;
    // Drop into the strip of sky between the clock and score. Keep the
    // horizon, controls and braking traffic visible throughout the animation.
    const slide=Math.max(0,1-(age-.12)/.25,(age-2.37)/.28);
    const x=88*d,y=(40-80*slide*slide)*d;
    const tilt=-.073-.14*slide;
    fb.blitRot(this.photo,x+2*d,y+2*d,tilt,1,{solid:rgb(0x282432)});
    fb.blitRot(this.photo,x,y,tilt);
  }
}
