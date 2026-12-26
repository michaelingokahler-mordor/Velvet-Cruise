import assert from 'node:assert/strict';

// Expected responses of the visible props in the coast, desert, lake and
// city fixtures. Some vineyard slots change art at a bend.
const loss = {
  umbrella_a:.08, umbrella_b:.08, surfboards:.12, cactus:.10, saguaro:.20,
  sign_left:.10, sign_right:.10, ice_sign:.10, beach_rail:.25, barrels:.25,
  haybale:.20, hitch_rail:.20, snow_marker:.03, snowman:.05, skull_post:.08,
  bush:.03, tumbleweed:0,
};

export function assertContact(m, r, p, expected, speed, label, visible=p.name) {
  const smashed = r.breakables.has(p);
  assert.equal(smashed, expected && visible in loss, label+' breakage');
  assert.equal(r.crashT>0, expected && !smashed && speed>.18, label+' crash');
  if (smashed) {
    const hit = r.breakables.last;
    assert.equal(hit.kind,visible,label+' object');
    assert.equal(r.tumbleT,-1,label+' rollover');
    assert.ok(r.speed>0 && Math.abs(r.speed-hit.speed*m.MAX_SPEED*(1-loss[visible]))<1e-6,label+' speed');
  } else if (expected && speed<=.18) assert.equal(r.speed,0,label+' solid stop');
}

export function checkBreakaways(m,track) {
  const z=track.stages[0].startSeg+846;
  const seg=track.segs[z],gas={throttle:1,brake:0,steer:0};
  const window=track.segs.slice(z-2,z+9),original=window.map(s=>s.sprites);
  const prop=name=>({name,x:-1.6,y:0,scale:1.6,flip:false,hit:/^bush_|tumbleweed/.test(name)?0:.05});
  const approach=(items,speed=.62)=>{
    seg.sprites=items;
    const r=new m.Race(track);
    r.state='race';r.playerX=-1.60;r.speed=m.MAX_SPEED*speed;
    r.position=(z-2.12)*m.SEG_LEN-m.PLAYER_Z;
    r.cars=[];r.updateTraffic=()=>{};
    return r;
  };
  const rand=Math.random;
  try {
    // At 20 Hz the sweep can reach the bushes beyond the fixture.
    for (const s of window) s.sprites=[];
    for (const kind of Object.keys(loss)) {
      const p=prop(kind==='bush'?'bush_a':kind);
      for (const dt of [1/20,1/60]) for (const speed of [.12,.95]) {
        const r=approach([p],speed);
        const before=JSON.stringify(p);
        let hits=0;
        r.events.breakaway=()=>hits++;
        r.update(dt,gas);
        assertContact(m,r,p,true,speed,kind,kind);
        assert.equal(hits,1);
        assert.equal(JSON.stringify(p),before,'must not modify the track');
        assert.equal(new m.Race(track).breakables.has(p),false);
        r.breakables.update(.08,0,speed,0,false);
        assert.equal(!!r.breakables.sway,loss[kind]>=.20,kind+' sway');
      }
    }

    // Both sides of the catch probability. No forced catches in the game.
    const board=prop('surfboards'), cactus=prop('cactus');
    Math.random=()=>.25;
    const miss=approach([board]);
    miss.update(1/60,gas);
    assert.ok(!miss.breakables.cargo);
    Math.random=()=>.249;
    for(const mode of ['left','right','brake','roof','crash']) {
      const r=approach([board,cactus]);
      r.update(1/60,gas);
      const b=r.breakables;
      assert.equal(b.hits,2);
      assert.equal(b.cargo.kind,'surfboards','only one object in the seat');
      for(let i=0;i<120;i++)b.update(1/60,0,.7,0,false);
      assert.equal(b.bursts.length,0);
      assert.ok(b.cargo,'must stay wedged on the straight');
      if(mode==='crash')r.crash(true);
      else b.update(1/60,mode==='left'?-2:mode==='right'?2:0,.7,mode==='brake'?1:0,mode==='roof');
      assert.equal(b.cargo,undefined);
      const bend=mode==='left'||mode==='right';
      assert.equal(b.departing.reason,bend?'bend':mode);
      if(bend)assert.equal(b.departing.direction,mode==='left'?1:-1);
      for(let i=0;i<60;i++)b.update(1/60,0,.7,0,false);
      assert.equal(b.departing,undefined);
      r.warp(0,200);
      assert.ok(!r.breakables.has(board)&&!r.breakables.hits);
    }
    const roof=approach([board]);
    roof.roof.reset(1);
    roof.update(1/60,gas);
    assert.ok(roof.breakables.last.closed&&!roof.breakables.cargo,'closed roof');
    const tree=prop('palm_a'),together=approach([board,tree],.95);
    together.update(1/20,gas);
    assert.ok(together.breakables.has(board)&&together.tumbleT>=0,'a rack cannot hide a tree');

    // At the Redwood turnoff a surfboard position is drawn as a rock.
    const originalFork=seg.forkLand,theme=seg.theme;
    try {
      const exit={...board,br:-1};
      const r=approach([exit]);
      seg.theme=2;
      seg.forkLand={blend:1,left:{},right:{}};
      r.position=(z-1)*m.SEG_LEN-m.PLAYER_Z;
      r.collide(1/60,.62);
      assert.ok(r.tumbleT>=0&&!r.breakables.has(exit),'rock on forest exit');
    } finally { seg.forkLand=originalFork;seg.theme=theme; }
  } finally { window.forEach((s,i)=>s.sprites=original[i]);Math.random=rand; }
}
