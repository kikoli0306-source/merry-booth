// Single-line pen paths, in writing order. Uppercase letters and ascenders rise above the baseline.
const ink = {
  A:[16,'M0 15 C6 10 12 0 14 1 C16 2 12 12 14 15 M4 10 L13 9'],
  B:[16,'M2 15 C5 10 7 5 8 1 M5 3 C10 -1 16 1 14 5 C12 8 8 8 7 8 C11 6 16 9 13 12 C10 16 4 16 2 15'],
  I:[10,'M2 3 C5 0 9 0 10 1 M7 1 C7 6 3 11 3 14 M0 15 C4 13 7 13 9 14'],
  L:[15,'M3 12 C10 5 13 -1 9 1 C5 3 1 13 2 15 C5 12 8 12 14 14'],
  S:[14,'M13 3 C13 -1 5 0 4 4 C2 8 12 8 11 12 C10 16 3 17 1 14'],
  T:[17,'M0 4 C5 0 11 3 17 1 M10 3 C9 7 6 13 5 15'],
  Y:[16,'M1 2 C5 2 3 9 7 9 C11 9 15 4 16 1 C13 5 10 12 6 16'],
  M:[18,'M1 15 C4 12 4 2 7 1 C10 0 7 12 9 12 C11 9 14 1 17 2 C20 3 13 15 17 14'],
  C:[15,'M14 3 C13 -2 5 1 2 7 C-1 14 5 17 12 12'],
  W:[21,'M2 2 C5 1 0 17 5 15 C8 14 10 6 12 3 C12 6 9 16 13 15 C16 14 20 5 20 1'],
  K:[17,'M7 1 C7 6 4 13 2 15 M16 1 C14 5 9 7 6 8 C10 9 12 14 16 13'],
  a:[11,'M1 13 C3 7 8 5 9 8 C9 11 4 16 2 14 C0 12 5 7 9 8 C8 11 6 15 9 14 L11 13'],
  b:[11,'M0 13 C4 8 10 -1 7 0 C4 1 0 13 2 14 C5 16 11 10 9 8 C7 6 4 10 3 11 L10 12'],
  c:[9,'M8 8 C7 5 2 8 1 11 C0 15 5 16 9 12'],
  d:[11,'M8 8 C5 5 0 10 1 13 C2 17 7 13 9 8 C11 3 13 0 12 0 C10 0 6 13 8 14 L11 12'],
  e:[9,'M0 12 C6 11 9 7 6 7 C1 7 0 13 3 14 C5 15 8 13 9 12'],
  f:[8,'M0 20 C3 15 4 0 9 0 C13 0 6 8 3 10 M1 10 L9 9'],
  g:[11,'M9 8 C6 5 0 10 2 13 C4 16 9 10 10 7 C8 14 5 22 1 21 C-3 20 3 15 11 12'],
  h:[11,'M0 14 C3 6 11 -1 7 0 C5 0 0 12 1 14 C4 12 5 7 8 7 C11 7 5 15 9 14 L11 13'],
  i:[6,'M0 13 C3 10 3 7 4 7 C3 10 1 15 4 14 L6 12 M5 4 l.1 -.4'],
  j:[7,'M0 13 C3 10 5 7 5 8 C4 14 2 20 -1 21 C-4 22 -2 17 1 16 L7 12 M6 4 l.1 -.4'],
  k:[11,'M0 14 C3 9 7 0 6 0 C3 -1 0 12 1 14 C3 12 7 6 9 7 C10 9 5 11 4 11 C6 14 8 15 11 12'],
  l:[7,'M0 13 C6 6 10 -1 6 0 C3 1 -2 14 3 14 C5 14 6 13 7 12'],
  m:[15,'M0 13 L3 7 L2 14 C5 11 6 7 8 7 C10 7 7 12 7 14 C10 10 12 7 14 8 C15 9 11 16 15 13'],
  n:[10,'M0 13 L3 7 L2 14 C5 10 7 7 9 7 C11 7 6 15 9 14 L10 13'],
  o:[10,'M8 7 C3 5 0 10 1 13 C2 17 9 13 9 9 C9 7 6 7 7 10 L10 11'],
  p:[10,'M0 20 L5 7 C3 12 8 6 10 7 C13 9 7 16 4 13'],
  q:[11,'M9 8 C5 5 0 10 1 13 C2 16 7 13 10 7 C8 12 7 18 7 21 M7 17 L11 14'],
  r:[8,'M0 13 C2 11 4 7 5 6 C3 10 4 10 6 8 L8 8'],
  s:[9,'M0 13 C4 10 8 5 7 7 C4 10 10 13 6 15 C4 16 3 14 4 13 L9 12'],
  t:[8,'M0 13 C4 9 8 1 7 2 C5 5 1 14 4 14 L8 12 M1 8 L9 7'],
  u:[11,'M0 12 C3 8 4 7 4 8 C3 11 0 15 4 14 C7 13 9 9 10 7 C9 10 6 15 10 14'],
  v:[10,'M0 12 C3 8 4 7 4 8 C2 11 2 15 4 14 C8 13 11 7 9 7 C7 7 7 11 10 11'],
  w:[13,'M0 12 C3 8 4 7 4 8 C1 14 3 16 6 12 L8 8 C5 15 8 16 11 12 C12 10 13 8 13 7'],
  x:[10,'M1 8 C5 5 6 15 9 14 M0 14 C3 12 7 9 10 7'],
  y:[11,'M0 12 C3 8 4 7 4 8 C0 15 5 16 10 7 C7 13 5 22 0 21 C-2 19 3 16 11 12'],
  ',':[5,'M3 14 L1 18'],'.':[5,'M2 14 l.1 -.3'],' ':[6,'']
};

const poems = [
  ['May the snow fall softly,', 'and the warmth of tonight', 'stay with you all winter.'],
  ['The snow takes its time.', 'Stay a little longer', 'in the light of the tree.'],
  ['May Christmas find you', 'where the kettle sings', 'and someone knows your cup.'],
  ['The city wears its lights.', 'We keep the smallest one', 'alive between our hands.'],
  ['Let the last train go.', 'There is snow on the steps', 'and music in the kitchen.'],
  ['A star above the rooftops,', 'a candle in the hall,', 'a place for you at the table.'],
  ['In the hush after carols,', 'may the room hold the sound', 'of everyone you love.'],
  ['Thaw your hands on the mug.', 'Leave your coat by the tree.', 'You can stay till morning.'],
  ['The tree keeps blinking', 'in a room gone quiet.', 'Some joys need no witness.'],
  ['Bells above the avenue,', 'snow on your lashes.', 'May the night take its time.'],
  ['Winter at the window,', 'Christmas on the radio,', 'your old seat still warm.'],
  ['May the gift you keep', 'be the laugh that escaped', 'when the camera flashed.'],
  ['A ribbon on the floor,', 'pine needles on the rug.', 'May the good things linger.'],
  ['Let the snow erase', 'the hurry from the street.', 'Keep the bells and the light.'],
  ['May the snow turn gold', 'at every lit window', 'on your way home.'],
  ['In the glow of the tree,', 'even the paper star', 'looks like it could wish.'],
  ['The year folds quietly.', 'Tuck this night inside', 'like a letter worth keeping.'],
  ['May the first snow fall', 'when you have nowhere to be', 'except where you are loved.'],
  ['A little frost on the glass,', 'a little gold in the room.', 'May Christmas be this kind.'],
  ['We have one small candle', 'and a very long night.', 'Look how far the light goes.'],
  ['The bells have stopped.', 'The snow is still coming.', 'There is time for one more song.'],
  ['May the lights on the tree', 'catch in the eyes of someone', 'you wish could stay longer.'],
  ['Tonight, the snow comes', 'all the way to the doorstep.', 'Let the warmth go further.'],
  ['May the ribbon come loose', 'and the whole room laugh', 'before the gift is opened.']
];

const deckKey = 'photo-booth-christmas-poems-v1';
let deck = {remaining:[], last:-1};

export function drawChristmasPoem() {
  try {
    const saved = JSON.parse(localStorage.getItem(deckKey));
    if (Array.isArray(saved?.remaining) && saved.remaining.every(index => Number.isInteger(index) && poems[index]) &&
        new Set(saved.remaining).size === saved.remaining.length) {
      deck = saved;
    }
  } catch {
    // Keep the in-memory sequence when browser storage is unavailable.
  }

  if (deck.remaining.length === 0) {
    const order = poems.map((_, index) => index);
    for (let i=order.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [order[i],order[j]] = [order[j],order[i]];
    }
    if (order.at(-1) === deck.last) {
      const j = Math.floor(Math.random()*(order.length-1));
      [order[j],order[order.length-1]] = [order.at(-1),order[j]];
    }
    deck.remaining = order;
  }
  deck.last = deck.remaining.pop();
  try { localStorage.setItem(deckKey, JSON.stringify(deck)); } catch {}
  return poems[deck.last];
}

export function penLetter(container, poem) {
  const namespace = 'http://www.w3.org/2000/svg';
  const bodyWidth = Math.max(...poem.map(line =>
    Array.from(line, letter => ink[letter][0]+1).reduce((total, width) => total+width, 0)
  ));
  const bodyScale = Math.min(.87, 250/bodyWidth);
  const lines = [
    ['Merry Christmas',1.31], ...poem.map(line => [line,bodyScale]),
    ['With love,',.82], ['Kiko',1.3]
  ];
  const svg = document.createElementNS(namespace,'svg');
  svg.setAttribute('viewBox','0 0 260 184');
  svg.setAttribute('aria-hidden','true');
  let y = 4;
  let step = 0;
  for (const [lineIndex,[line,scale]] of lines.entries()) {
    let x = 4;
    for (const letter of line) {
      const [width,shape] = ink[letter];
      for (const stroke of shape.split(/(?=M)/).filter(Boolean)) {
        const path = document.createElementNS(namespace,'path');
        path.setAttribute('d',stroke);
        path.setAttribute('transform',`translate(${x} ${y}) scale(${scale})`);
        path.setAttribute('pathLength','1');
        path.style.animationDelay = 1.1+step*.061+'s';
        svg.append(path);
        step++;
      }
      x += (width+1)*scale;
    }
    y += scale*26+([0,3].includes(lineIndex) ? 7 : 1);
  }
  container.replaceChildren(svg);
}
