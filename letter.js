// Single-line pen paths, in writing order. Uppercase letters and ascenders rise above the baseline.
const ink = {
  M:[18,'M1 15 C4 12 4 2 7 1 C10 0 7 12 9 12 C11 9 14 1 17 2 C20 3 13 15 17 14'],
  C:[15,'M14 3 C13 -2 5 1 2 7 C-1 14 5 17 12 12'],
  W:[21,'M2 2 C5 1 0 17 5 15 C8 14 10 6 12 3 C12 6 9 16 13 15 C16 14 20 5 20 1'],
  K:[17,'M7 1 C7 6 4 13 2 15 M16 1 C14 5 9 7 6 8 C10 9 12 14 16 13'],
  a:[11,'M1 13 C3 7 8 5 9 8 C9 11 4 16 2 14 C0 12 5 7 9 8 C8 11 6 15 9 14 L11 13'],
  c:[9,'M8 8 C7 5 2 8 1 11 C0 15 5 16 9 12'],
  d:[11,'M8 8 C5 5 0 10 1 13 C2 17 7 13 9 8 C11 3 13 0 12 0 C10 0 6 13 8 14 L11 12'],
  e:[9,'M0 12 C6 11 9 7 6 7 C1 7 0 13 3 14 C5 15 8 13 9 12'],
  f:[8,'M0 20 C3 15 4 0 9 0 C13 0 6 8 3 10 M1 10 L9 9'],
  g:[11,'M9 8 C6 5 0 10 2 13 C4 16 9 10 10 7 C8 14 5 22 1 21 C-3 20 3 15 11 12'],
  h:[11,'M0 14 C3 6 11 -1 7 0 C5 0 0 12 1 14 C4 12 5 7 8 7 C11 7 5 15 9 14 L11 13'],
  i:[6,'M0 13 C3 10 3 7 4 7 C3 10 1 15 4 14 L6 12 M5 4 l.1 -.4'],
  k:[11,'M0 14 C3 9 7 0 6 0 C3 -1 0 12 1 14 C3 12 7 6 9 7 C10 9 5 11 4 11 C6 14 8 15 11 12'],
  l:[7,'M0 13 C6 6 10 -1 6 0 C3 1 -2 14 3 14 C5 14 6 13 7 12'],
  m:[15,'M0 13 L3 7 L2 14 C5 11 6 7 8 7 C10 7 7 12 7 14 C10 10 12 7 14 8 C15 9 11 16 15 13'],
  n:[10,'M0 13 L3 7 L2 14 C5 10 7 7 9 7 C11 7 6 15 9 14 L10 13'],
  o:[10,'M8 7 C3 5 0 10 1 13 C2 17 9 13 9 9 C9 7 6 7 7 10 L10 11'],
  p:[10,'M0 20 L5 7 C3 12 8 6 10 7 C13 9 7 16 4 13'],
  r:[8,'M0 13 C2 11 4 7 5 6 C3 10 4 10 6 8 L8 8'],
  s:[9,'M0 13 C4 10 8 5 7 7 C4 10 10 13 6 15 C4 16 3 14 4 13 L9 12'],
  t:[8,'M0 13 C4 9 8 1 7 2 C5 5 1 14 4 14 L8 12 M1 8 L9 7'],
  u:[11,'M0 12 C3 8 4 7 4 8 C3 11 0 15 4 14 C7 13 9 9 10 7 C9 10 6 15 10 14'],
  v:[10,'M0 12 C3 8 4 7 4 8 C2 11 2 15 4 14 C8 13 11 7 9 7 C7 7 7 11 10 11'],
  w:[13,'M0 12 C3 8 4 7 4 8 C1 14 3 16 6 12 L8 8 C5 15 8 16 11 12 C12 10 13 8 13 7'],
  y:[11,'M0 12 C3 8 4 7 4 8 C0 15 5 16 10 7 C7 13 5 22 0 21 C-2 19 3 16 11 12'],
  ',':[5,'M3 14 L1 18'],'.':[5,'M2 14 l.1 -.3'],' ':[6,'']
};

export function penLetter(container) {
  const namespace = 'http://www.w3.org/2000/svg';
  const lines = [
    ['Merry Christmas',1.31], ['May the snow fall softly,',.87],
    ['and the warmth of tonight',.87], ['stay with you all winter.',.87],
    ['With love,',.82], ['Kiko',1.3]
  ];
  const svg = document.createElementNS(namespace,'svg');
  svg.setAttribute('viewBox','0 0 260 184');
  svg.setAttribute('aria-hidden','true');
  let y = 4;
  let step = 0;
  for (const [line,scale] of lines) {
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
    y += scale*26+(line.endsWith('Christmas') || line.endsWith('.') ? 7 : 1);
  }
  container.append(svg);
}
