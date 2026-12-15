import type { DrawSurface } from '../core/draw-surface';
import { rgb } from '../core/fb';
import { HORIZON } from './config';

// Coordinates on a 100 × 32 grid measured up from the waterline.
// The distant line has a lower contrast, even on the sunlit faces.
const far = [0xc79e95,0xb49293,0xe6b69d,0xf5c9a1,0xa18a86].map(rgb);
const near = [0xb77b61,0x905e58,0xda996d,0xf6c385,0x725556].map(rgb);
type Plane = [number, ...number[]];
const shelves:Plane[]=[
  [0,0,0, 7,5, 14,6, 19,15, 23,16, 25,25, 30,26, 33,32, 45,32, 48,30, 55,29, 59,22, 65,21, 67,14, 70,13, 74,21, 80,20, 84,12, 91,10, 94,4, 100,0],
  [1,6,0, 20,14, 23,16, 25,25, 33,28, 29,14, 37,0],
  [2,30,26, 33,32, 45,32, 48,30, 55,29, 59,22, 65,21, 67,14, 54,16, 46,26],
  [3,33,32, 45,32, 48,30, 55,29, 47,28, 40,30, 33,30],
  [1,43,27, 45,17, 40,13, 46,10, 49,0, 37,0],
  [2,15,7, 29,14, 45,16, 55,11, 33,12, 25,8],
  [1,54,15, 67,14, 70,13, 74,21, 79,19, 76,9, 86,0, 59,0],
  [2,76,21, 80,20, 84,12, 91,10, 94,4, 81,9],
  [4,1,0, 24,5, 29,3, 37,5, 53,3, 60,6, 75,2, 87,4, 98,0],
];
const stacks:Plane[]=[
  [0,0,0, 6,4, 11,5, 16,13, 19,14, 22,24, 27,26, 32,17, 35,16, 39,5, 43,6, 47,19, 52,21, 55,30, 60,32, 65,31, 69,22, 73,20, 77,9, 83,7, 87,12, 92,10, 96,3, 100,0],
  [1,6,0, 16,13, 19,14, 22,24, 27,26, 23,10, 28,0],
  [2,27,26, 32,17, 35,16, 39,5, 31,8, 29,17, 25,18],
  [1,37,0, 43,6, 47,19, 52,21, 55,30, 60,32, 57,18, 54,17, 50,5, 62,0],
  [2,60,32, 65,31, 69,22, 73,20, 77,9, 83,7, 88,2, 71,6, 65,19, 58,23],
  [3,60,32, 65,31, 69,22, 65,24, 64,28, 60,29],
  [2,46,13, 59,16, 71,13, 66,11, 58,13],
  [1,83,7, 87,12, 92,10, 88,8, 91,0, 79,0],
  [4,3,0, 22,4, 43,1, 50,5, 61,3, 67,5, 78,3, 92,2, 99,0],
];

export function headlands(fb:DrawSurface, offset:number):void {
  const shift=Math.floor(offset);
  const draw=(at:number,width:number,height:number,planes:Plane[],palette:number[])=>{
    // Wrap each island independently so the cut never runs through its face.
    const x=((at-shift+width)%640+640)%640-width;
    if(x>=fb.w)return;
    for(const plane of planes) {
      const points:number[]=[];
      for(let j=1;j<plane.length;j+=2)
        points.push(x+plane[j]*width/100,HORIZON-plane[j+1]*height/32);
      fb.poly(points,palette[plane[0]]);
    }
  };
  draw(48,187,24,stacks,far);
  draw(257,157,24,shelves,far);
  draw(467,139,17,stacks,far);
  draw(-36,230,33,shelves,near);
  draw(296,76,17,stacks,near);
  draw(438,110,21,shelves,near);
}

// Front row along the existing waterfront in far_s5. A stepped roof line,
// gaps for the harbour and the same panorama offset keep the city anchored.
const towers=[
  [387,8,7],[397,5,11],[402,8,8],[412,6,14],[419,7,10],[428,10,19],
  [439,5,13],[447,8,24],[455,7,18],[464,9,10],[474,4,14],[481,11,8],
  [501,8,5],[511,6,9],[519,7,7],[529,5,4],
];
const walls=[0x302450,0x3e2b61,0x493062].map(rgb);
const windows=[0xffb875,0xffdb9c,0xcf8bb6].map(rgb);

export function bayFront(fb:DrawSurface,offset:number,approach:number):void {
  if(approach<=0)return;
  for(let i=0;i<towers.length;i++){
    const [at,w,max]=towers[i];
    const x=((at-Math.floor(offset)+w)%640+640)%640-w;
    if(x>=fb.w)continue;
    const h=Math.round(max*approach);
    if(!h)continue;
    fb.rect(x,HORIZON-h,w,h,walls[i%3]);
    fb.rect(x,HORIZON-h,2,h,walls[0]);
    if(h>=16)fb.rect(x+2,HORIZON-h-2,w-4,2,walls[i%3]);
    for(let y=2;y<h-1;y+=3)for(let k=1;k<w-1;k+=3){
      const id=i*13+y*3+k*7;
      if(id%7<4)fb.rect(x+k,HORIZON-y,id%3===0?2:1,1,windows[id%3]);
    }
  }
}
