import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

export function diff(a,b){
  let n=0;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])n++;
  return n;
}

export async function forkRenderer(m,banks,out){
  const file=resolve(out,'hud.mjs');
  await build({stdin:{contents:"export {Hud,drawForkPanel} from './src/game/ui';",resolveDir:process.cwd(),loader:'ts'},
    outfile:file,bundle:true,format:'esm',platform:'node'});
  const {Hud,drawForkPanel}=await import(pathToFileURL(file));

  // Use a fresh renderer and repeatable weather for each control image.
  // Suppress just one icon on the advance board or one warning chevron.
  return function frame(race,mode,prop,icon){
    const random=Math.random,seed=race.seed;
    try{
      let state=913;
      Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      const bank=banks[mode],ctx=m.createRenderContext(mode),view=new m.Renderer(ctx,bank);
      view.time=4;
      if(prop){
        const sprite=view.sprite.bind(view);
        if(icon){
          const filtered=Object.create(bank);
          filtered.get=name=>name===icon?undefined:bank.get(name);
          const blank=new m.Renderer(ctx,filtered),sign=view.forkSign.bind(view);
          view.sprite=(p,...args)=>{
            if(p===prop)view.forkSign=blank.forkSign.bind(blank);
            sprite(p,...args);
            view.forkSign=sign;
          };
        }else view.sprite=(p,...args)=>{if(p!==prop)sprite(p,...args);};
      }
      view.render(race);
      new Hud().draw(ctx.logical,race,false,4);
      const before=ctx.fb.data.slice();
      drawForkPanel(ctx.logical,bank,race,4);
      return {fb:ctx.fb,scale:ctx.profile.scale,panel:diff(before,ctx.fb.data)};
    }finally{Math.random=random;race.seed=seed;}
  };
}
