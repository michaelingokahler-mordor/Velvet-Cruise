// node tools/qa/check-finale-exit.mjs [output directory] [archived scene.mjs]
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadFinale} from './finale-support.mjs';

const output=resolve(process.argv[2]??'output/finale-exit');
const {m,createScene}=await loadFinale(output,process.argv[3]);
const track=new m.Track(),fps=60,hop=2*fps,land=2.5*fps;
const cases=[];

function check(mode,{id,skin}){
  // C has no full-screen flash. Compare actual framebuffer colours before speech.
  const {sc,fb}=createScene({mode,skin,track,letter:'C'});
  const scale=fb.w/sc.fb.w,car=m.createRenderContext(mode);
  const empty=sc.bank.get(skin+'_empty');
  const occupied=[0,1].map(i=>sc.bank.get(skin+'_straight_'+i));
  // Independent full car as a reference, including the taller spoiler on Toro.
  car.fb.clear(0);
  car.logical.blit(empty,160,174,1);
  const deck=[];
  const spans=Array.from({length:fb.h},(_,y)=>{
    const row=car.fb.data.subarray(y*fb.w,(y+1)*fb.w);
    if(y>=(id==='toro'?135:139)*scale){
      for(let x=0;x<row.length;x++)if(row[x])deck.push(y*fb.w+x);
    }
    return [row.findIndex(Boolean),row.findLastIndex(Boolean)];
  });
  assert.ok(deck.length>0,mode+' '+id+' missing rear body');

  const people=['driver','lady'].map(name=>({
    poses:[0,1].map(i=>sc.bank.get('cheer_'+name+'_'+i)),mask:m.createRenderContext(mode)
  }));
  const blit=sc.fb.blit.bind(sc.fb);
  let seated=0;
  sc.fb.blit=(sprite,x,y,...args)=>{
    if(occupied.includes(sprite))seated++;
    const p=people.find(p=>p.poses.includes(sprite));
    if(p){
      p.count++;
      p.x=x;p.y=y;
      p.mask.logical.blit(sprite,x,y,...args);
    }
    blit(sprite,x,y,...args);
  };
  const rec={mode,id,coveredFrames:0,maxCovered:0,failures:{}};
  cases.push(rec);
  for(let frame=1;frame<=land;frame++){
    seated=0;
    for(const p of people){p.count=0;p.mask.fb.clear(0);}
    sc.update(0,1000/fps);
    if(frame<hop)continue;
    const fail=reason=>{rec.failures[reason]??=frame;};
    const jumping=frame>hop;
    if(seated!==Number(!jumping)||people.some(p=>p.count!==Number(jumping)))fail('occupant count');
    if(!jumping)continue;
    let covered=0;
    for(const i of deck)if(fb.data[i]!==car.fb.data[i])covered++;
    if(covered){fail('rear body overwritten');rec.coveredFrames++;rec.maxCovered=Math.max(rec.maxCovered,covered);}
    for(const [j,p] of people.entries()){
      if(!p.count)continue;
      if(frame===hop+1&&(p.x!==[148,172][j]||Math.abs(p.y-166)>2))fail('seat origin');
      // Check the head centre and the bottom five rows of each rendered figure.
      // Feet may emerge only outside the car's silhouette on their own side.
      let head=0,feet=0;
      for(let y=(p.y-42)*scale;y<p.y*scale;y++){
        for(let x=(p.x-14)*scale;x<(p.x+14)*scale;x++){
          const i=y*fb.w+x,c=p.mask.fb.data[i];
          if(!c||fb.data[i]!==c)continue;
          if(y<(p.y-32)*scale&&Math.abs(x+0.5-p.x*scale)<4*scale)head++;
          if(y<(p.y-5)*scale)continue;
          feet++;
          const [left,right]=spans[y];
          if(left>=0&&(j===0?x>=left:x<=right))fail('feet inside body');
        }
      }
      if(head<75*scale*scale)fail('head obscured');
      if(frame===land&&(!feet||p.y!==175||p.x!==[92,228][j]))fail('landing');
    }
  }
}

for(const mode of ['classic','plus'])for(const car of m.CARS)check(mode,car);
const failures=cases.filter(c=>Object.keys(c.failures).length);
writeFileSync(resolve(output,'exit.json'),JSON.stringify({fps,hop,land,cases},null,2));
assert.equal(failures.length,0,JSON.stringify(failures));
console.log('PASS finale exit in '+cases.length+' cases, '+(land-hop)+' jump frames each.');
