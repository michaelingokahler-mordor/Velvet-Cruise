import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadBanks} from './plus-render-support.mjs';

// Keep the real scene, update loop and drawing code. Only replace Phaser boot
// and the devices normally connected by MainScene.create().
export async function loadFinale(output,sceneFile){
  mkdirSync(output,{recursive:true});
  if(!sceneFile){
    sceneFile=resolve(output,'scene.mjs');
    const src=readFileSync('src/main.ts','utf8');
    const boot=/boot\(\);\s*$/;
    assert.match(src,boot,'Cannot locate MainScene boot');
    const contents=src.replace(boot,`
      export { MainScene, FINALES, CARS, createRenderContext, THEMES, SpriteBank, Track, Race,
               t, textWidth, C, GRAD_SUN, DIFFS, Renderer, Input };
      export * from "./core/fb";
      export * from "./core/materials";
      export * from "./game/badges";
    `);
    await build({
      stdin:{contents,resolveDir:resolve('src'),loader:'ts'},
      outfile:sceneFile,bundle:true,platform:'node',format:'esm',
      define:{'import.meta.env.VITE_LOCAL_SERVICES':'"true"'},
      plugins:[{name:'headless',setup(b){
        b.onResolve({filter:/^phaser$/},()=>({path:'phaser',namespace:'headless'}));
        b.onLoad({filter:/.*/,namespace:'headless'},()=>({contents:'export default {Scene:class{}};',loader:'js'}));
      }}]
    });
  }
  globalThis.ImageData=class{
    constructor(w,h){this.width=w;this.height=h;this.data=new Uint8ClampedArray(w*h*4);}
  };
  globalThis.document={createElement:()=>({getContext:()=>({})})};
  globalThis.location={hash:''};
  const storage=new Map();
  globalThis.localStorage={
    getItem:key=>storage.get(key)??null,
    setItem:(key,value)=>storage.set(key,String(value)),
    removeItem:key=>storage.delete(key),
    clear:()=>storage.clear()
  };
  const m=await import(pathToFileURL(resolve(sceneFile))),banks=loadBanks(m);
  const noop=()=>{};
  function createScene({mode='classic',letter='A',mood=80,skin='player',touchMode=false,track=new m.Track()}={}){
    const sc=new m.MainScene(),ctx=m.createRenderContext(mode);
    Object.assign(sc,{
      renderContext:ctx,fb:ctx.logical,bank:banks[mode],race:new m.Race(track,false,0,sc.diff),
      audio:new Proxy({},{get:(target,key)=>target[key]??noop}),
      links:{endFrame:noop},screenTex:{refresh:noop},painter:{},ctx2d:{putImageData:noop},
      input2:{touchMode,hit:()=>false,poll:noop,takeTaps:()=>[],endFrame:noop}
    });
    sc.lady.mood=mood;
    sc.lady.onSpeak=s=>sc.audio.voice(s);
    sc.race.skin=skin;
    sc.startEnding(letter);
    return {sc,fb:ctx.fb};
  }
  return {m,banks,createScene};
}
