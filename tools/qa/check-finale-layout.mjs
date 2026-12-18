// node tools/qa/check-finale-layout.mjs [output directory] [archived scene.mjs]
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {loadFinale} from './finale-support.mjs';
import {saveFrame} from './plus-render-support.mjs';

const output=resolve(process.argv[2]??'output/finale-layout');
const {m,createScene}=await loadFinale(output,process.argv[3]);
const track=new m.Track(); // The celebrations only read the route.
const fps=60,frames=7*fps; // includes a full bob after landing and the entire speech
const minContrast=4.5;
const cases=[],failures=[];
const linear=Array.from({length:256},(_,i)=>{
  const c=i/255;
  return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;
});
const luminance=c=>0.2126*linear[c&255]+0.7152*linear[c>>>8&255]+0.0722*linear[c>>>16&255];
const hex=c=>'#'+Buffer.from([c&255,c>>>8&255,c>>>16&255]).toString('hex');

// Use the original drawing calls rather than fixed coordinates or sprite bounds.
// Sprite masks include actual scaling, alpha holes, animation and rise clipping.
function capture(sc,fb,mode){
  const award=sc.bank.get(sc.fin.trophy);
  const vehicles=new Set(['empty','straight_0','straight_1','brake_straight']
    .map(name=>sc.bank.get(sc.race.visualSkin+'_'+name)).filter(Boolean));
  const body=sc.bank.get(sc.race.visualSkin+'_empty').data;
  const trophy=new m.FB(fb.w,fb.h),car=new m.FB(fb.w,fb.h);
  const speech=m.createRenderContext(mode),words=m.createRenderContext(mode);
  const layers=[trophy.data,car.data,speech.fb.data,words.fb.data];
  const blit=fb.blit.bind(fb);
  fb.blit=(sprite,...args)=>{
    if(sprite===award)trophy.blit(sprite,...args);
    // The rear deck during the exit is a view into the bottom rows of the car.
    const deck=sprite.data.buffer===body.buffer && sprite.data.byteOffset>=body.byteOffset &&
      sprite.data.byteOffset+sprite.data.byteLength===body.byteOffset+body.byteLength;
    if(vehicles.has(sprite)||deck)car.blit(sprite,...args);
    blit(sprite,...args);
  };
  const surface=sc.fb;
  const draw=sc.lady.draw.bind(sc.lady),rect=surface.rect.bind(surface);
  const pset=surface.pset.bind(surface),rectA=surface.rectA.bind(surface);
  let passenger,bubble,flash;
  sc.lady.draw=(...args)=>{
    passenger=true;
    draw(...args);
    passenger=false;
  };
  surface.rect=(x,y,w,h,c)=>{
    // Floating hearts are drawn as single pixels before the bubble's first rect.
    if(passenger&&(bubble||w>1)){
      bubble=true;
      speech.logical.rect(x,y,w,h,c);
    }
    rect(x,y,w,h,c);
  };
  surface.pset=(x,y,c)=>{
    // Heading, its outline and subtitle. The later continue prompt is separate.
    if(!passenger&&y<surface.h-20)words.logical.pset(x,y,c);
    pset(x,y,c);
  };
  surface.rectA=(x,y,w,h,c,a)=>{
    if(x===0&&y===0&&w===surface.w&&h===surface.h&&c===m.rgb(sc.fin.cols[0])&&a>0)flash=true;
    rectA(x,y,w,h,c,a);
  };
  return {layers,step(){
    flash=bubble=false;
    for(const data of layers)data.fill(0);
    sc.update(0,1000/fps);
    return flash;
  }};
}

// Read the final colour on both sides of each visible glyph edge. The source
// masks tell us which pixels belong together even while a full-screen flash runs.
function contrast(fb,layers,record,frame){
  const [,,speech,words]=layers;
  const paper=m.rgb(0xfff8f0),pink=m.rgb(0xc8286a),blue=m.rgb(0x2a5ab8);
  const offsets=[-1,1,-fb.w,fb.w];
  function sample(name,layer,i,back){
    for(const delta of offsets){
      const j=i+delta;
      if(layer[j]!==back)continue;
      const fg=fb.data[i],bg=fb.data[j],a=luminance(fg),b=luminance(bg);
      const ratio=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
      if(!record[name]||ratio<record[name].ratio){
        record[name]={ratio,frame,x:i%fb.w,y:Math.floor(i/fb.w),fg:hex(fg),bg:hex(bg)};
      }
    }
  }
  for(let i=0;i<speech.length;i++){
    if(speech[i]===pink||speech[i]===blue)sample('speech',speech,i,paper);
    if(words[i]===m.C.white)sample('subtitle',words,i,m.C.ink);
    else if(words[i]&&m.GRAD_SUN.includes(words[i]))sample('title',words,i,m.C.ink);
  }
}

function check(mode,letter,mood,level){
  const name=[mode,letter,level].join('-');
  const {sc,fb}=createScene({mode,letter,mood,track});
  assert.equal(sc.lady.level,level);
  assert.equal(sc.fin,m.FINALES[letter]);
  const {layers,step}=capture(sc,fb,mode);
  const [trophy,car,speech,words]=layers;
  const rec={name,speechFrames:0,titleFrames:0,flashFrames:0,overlap:{},contrast:{}};
  cases.push(rec);
  for(let frame=1;frame<=frames;frame++){
    const flash=step();
    if(flash){
      rec.flashFrames++;
      contrast(fb,layers,rec.contrast,frame);
    }
    let award=0,vehicle=0,line=0,heading=0;
    const hits={trophySpeech:0,trophyCar:0,trophyTitle:0,speechTitle:0,speechCar:0,titleCar:0};
    for(let i=0;i<trophy.length;i++){
      if(trophy[i]){
        award++;
        if(speech[i])hits.trophySpeech++;
        if(car[i])hits.trophyCar++;
        if(words[i])hits.trophyTitle++;
      }
      if(car[i]){
        vehicle++;
        if(words[i])hits.titleCar++;
      }
      if(speech[i]){
        line++;
        if(words[i])hits.speechTitle++;
        if(car[i])hits.speechCar++;
      }
      if(words[i])heading++;
    }
    for(const [key,pixels] of Object.entries(hits)){
      if(!pixels)continue;
      const report=rec.overlap[key]??={frames:0,max:0};
      report.frames++;
      if(pixels>report.max)Object.assign(report,{max:pixels,frame});
    }
    assert.equal(line>0,!!sc.lady.box,name+' bubble mask at '+frame);
    if(line){
      assert.ok(award&&vehicle,name+' missing trophy or car at '+frame);
      assert.equal(sc.lady.id,sc.fin.lines[level]);
      rec.speechFrames++;
      if(heading)rec.titleFrames++;
    }
    if(level===3&&(frame===203||frame===206||frame===242))saveFrame(fb,resolve(output,name+'-'+frame+'.png'));
  }
  if(rec.speechFrames<fps||!rec.titleFrames||sc.lady.box)failures.push(name+' incomplete speech or title');
  for(const [key,v] of Object.entries(rec.overlap))failures.push(name+' '+key+' '+v.max+' px at frame '+v.frame);
  if(letter==='A'||letter==='D'){
    for(const key of ['speech','title','subtitle']){
      const v=rec.contrast[key];
      if(!v||v.ratio<minContrast)failures.push(name+' '+key+' contrast '+(v?v.ratio.toFixed(3)+' at frame '+v.frame:'not measured during flash'));
    }
  }
}

for(const mode of ['classic','plus'])for(const letter of 'ABCDE'){
  const random=Math.random;
  try{
    for(const [level,mood] of [15,40,65,90].entries()){
      let seed=letter.charCodeAt(0)*991;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      check(mode,letter,mood,level);
    }
  }finally{Math.random=random;}
  console.log(mode,letter,'checked all four moods');
}
writeFileSync(resolve(output,'layout.json'),JSON.stringify({fps,frames,minContrast,cases,failures},null,2));
assert.equal(failures.length,0,failures.join('\n'));
console.log('PASS finale masks and flash contrast in '+cases.length+' cases, '+frames+' frames each.');
