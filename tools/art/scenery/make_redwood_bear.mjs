// A brown bear at the edge of Redwood Pass. The nose points to the road.
// The far paws sit two rows above the near paws in the game's perspective.
import {PNG} from 'pngjs';
import {writeFileSync} from 'node:fs';

const bear = new PNG({width:56, height:38});
const palette = {
  K:0x191522, D:0x30202a, b:0x482b2c, c:0x69392b,
  r:0x94502d, h:0xbc733b, a:0xd29154, g:0xf2bc76,
  n:0x55414a,
};

// Rounded ears and a pale muzzle stay readable in the smaller mip levels.
const rows = [
  '.......................rchrrr...........................',
  '....................rrrhaaahhrrr........................',
  '..................rrhhhaahhhhhhhrr......................',
  '...............chhhraahhhhrrhhrrhhrr....rrr.............',
  '...bccb.......chrbbhcrrhrrrrrrhhrrhhhrrrhhhrrr..........',
  '..bcrrcb....bchrDDbhrrrrrrrrrrrrrrhhhhhhhaahhhrr........',
  '..cbDbcrrhhhhrrbDKbhrrcccrrcrrrrrrrrhrrrrrrrhhhar.......',
  '..bDDcrrhhahhhrrbDcrcccccccrccrrrrrrrrrrrrrrrrrhhr......',
  '..bDcrhhaahhrrrhrcccccccccccccrrrrccrrcrcccrrrrhhhr.....',
  '...brrhhrrhrrccrrrrccccbbccccccccccccccccccccrrrhhhr....',
  '...crrcrrrrcccccrrrccccbbbcccccccbcccccccccccrrrrhhhr...',
  '..brcccchrrchhrcccrcrcccbbbccbbbbbbccccccrcccrrrrrhhr...',
  '..bcKKbrrccDKKbcbbccrrccccbbbcbbbbbbbbccccrcccccrrrhhr..',
  '..bcKgbrrccKgKbcbbbcrrrcccbccbbbbbbbbbbcccrrrccccrrrhr..',
  '..bbDbhaaahbDDccbbbcrrrccccccbbbbbbbbbbbcccrrrcccrrrhr..',
  '.Dbbcaagggahrcccbbbcrrcccrcccbbbcbbbbbbcccrcrrrcccrrrr..',
  '.DbbahgggaahhrrcbbDccrcccrccbbbbbbbbbbcccrrccrrcccrrrr..',
  '..cKKKKKgaahhrcbbDcccrccccccbbbbbbbbbbcccrrrcccccccrrr..',
  '.DKnnnKKaaahrccbDccccccccccbbbccbbbbbbccccrrcccccccrrc..',
  '.DKKKKKKahhrcbbDccccccccccbbbcbbbbbbbbbbcccccccccccrrc..',
  '..DKKKKhhrrcbbDcccbcccccccccbbbbbbbcbbbbccccccccccrrc...',
  '...crDKcaarbbDbbbbbcccccccccbbbbbbbbbbbcccccccccccrrc...',
  '....bKKKKbbbDbbbbbbcccccbbbbbDbDbbbbbbcccccccccccrrc....',
  '.....DbcccbDbbbbbbbcccccbbbbDDDDDDbbbbbccccccccccrrc....',
  '......DDDDKbbbbbbbbcccccbbbDDDDDDDDbbbbbccccccccrrc.....',
  '.........KbbbbDbcbbbbcccbbDDDKDDDKDDbbbbccccccccrrc.....',
  '.........KbbbDDbbbbbbcccbbDK......KDbbbbbcccccccrc......',
  '.........KbbDDDKbbbbccccbD........KDDbbbbbccccccrc......',
  '.........KbbDDDKbbbbcccbbD........KDDbbbbbccccccrc......',
  '.........KbDDDDKbbbbcccbb.........KDbbDDbccccccrc.......',
  '.........KDbbDDKbbbbccbbD.........KDbDDDDbbccccrc.......',
  '........KDbDDDKDbbbbccbbD.........KbDDDDDbbbcccrc.......',
  '.......KbbbDDDKDbbbbbbbD.........KbbbDDDDbbbccrc........',
  '......KbcbbDDDKDbbbbbbbD........KbbbbbDDDbccccrc........',
  '......KDDDDDDKDcccccbbbD.......KDDDDDDDKbbccccc.........',
  '.......KKKKKKbcbbbcbbbbD........KKKKK.Kcccbcccbc........',
  '...........KcbDbbDbbbbbD.............KcbDbbDbbbc........',
  '...........KDDKDDKDDDDDK.............KDDKDDKDDDK........',
];

for (const [y, row] of rows.entries()) {
  if (row.length !== bear.width) throw Error('Invalid row ' + y);
  for (const [x, key] of [...row].entries()) {
    if (key === '.') continue;
    if (!(key in palette)) throw Error('Unknown colour ' + key);
    bear.data.writeUInt32BE(palette[key]*256+255, (y*bear.width+x)*4);
  }
}

writeFileSync(new URL('out/redwood_bear.png', import.meta.url), PNG.sync.write(bear));
