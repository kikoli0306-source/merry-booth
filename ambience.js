const clamp = value => Math.max(0, Math.min(1, value));

export async function animateTitle(canvas, title) {
  try { await document.fonts.load('120px Explora', title); } catch {}
  if (canvas.parentElement.hidden) return;
  const context = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  const maskContext = mask.getContext('2d', {willReadFrequently:true});
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width, height, letters, dust, snow;
  let start;

  function layout() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
    context.scale(scale,scale);

    maskContext.font = '150px Explora, cursive';
    const originalWidth = maskContext.measureText(title).width;
    const size = Math.min(208, 150*(width*.84)/originalWidth, height*.32);
    const font = size+'px Explora, cursive';
    maskContext.font = font;
    const textWidth = maskContext.measureText(title).width;
    mask.width = Math.ceil(textWidth+size*.5);
    mask.height = Math.ceil(size*1.38);
    const left = size*.23;
    const baseline = size*.92;
    maskContext.font = font;
    maskContext.fillStyle = '#fffaf3';
    maskContext.fillText(title,left,baseline);
    const edges = [0, ...Array.from(title, (_, i) => Math.round(left+maskContext.measureText(title.slice(0,i+1)).width)), mask.width];
    letters = edges.slice(0,-1).map((x,i) => ({x, width:edges[i+1]-x, delay:Math.max(0,i-1)*94}));

    const pixels = maskContext.getImageData(0,0,mask.width,mask.height).data;
    dust = [];
    const spacing = width<500 ? 3 : 4;
    for (let y=0; y<mask.height; y+=spacing) {
      for (let x=0; x<mask.width; x+=spacing) {
        if (pixels[(y*mask.width+x)*4+3]<45) continue;
        const letter = letters.find(part => x<part.x+part.width);
        dust.push({x,y,delay:letter.delay+Math.random()*320,dx:(Math.random()-.5)*130,dy:(Math.random()-.5)*110,
          size:.45+Math.random()*1.3, sparkle:Math.random()<.13});
      }
    }
    snow = Array.from({length:width<500 ? 48 : 88}, () => ({
      x:Math.random()*width, y:Math.random()*height, speed:7+Math.random()*23, phase:Math.random()*6.28, size:.4+Math.random()*1.5
    }));
  }

  function star(x,y,radius) {
    context.moveTo(x-radius,y);
    context.lineTo(x+radius,y);
    context.moveTo(x,y-radius);
    context.lineTo(x,y+radius);
  }
  const observer = new ResizeObserver(layout);
  observer.observe(canvas);
  layout();

  function draw(time) {
    if (canvas.parentElement.hidden) { observer.disconnect(); return; }
    start ??= time;
    const elapsed = time-start;
    const left = (width-mask.width)/2;
    const top = height*.48-mask.height*.53;
    context.clearRect(0,0,width,height);
    context.fillStyle = '#fffaf0';
    for (const flake of snow) {
      const x = flake.x+Math.sin(elapsed/1900+flake.phase)*12;
      const y = (flake.y+elapsed*flake.speed/1000)%height;
      context.globalAlpha = .18+.43*(1+Math.sin(elapsed/920+flake.phase))/2;
      context.fillRect(x,y,flake.size,flake.size);
    }

    context.shadowColor = '#f9e5cd';
    context.shadowBlur = 10;
    for (const letter of letters) {
      const progress = reduced ? 1 : clamp((elapsed-letter.delay-310)/650);
      if (!progress || !letter.width) continue;
      context.globalAlpha = progress*.9;
      context.drawImage(mask,letter.x,0,letter.width,mask.height,left+letter.x,top,letter.width,mask.height);
    }
    context.shadowBlur = 0;

    if (!reduced) {
      context.strokeStyle = '#fff7e8';
      context.lineWidth = .65;
      for (const particle of dust) {
        const progress = clamp((elapsed-particle.delay)/875);
        if (!progress || progress===1) continue;
        const drift = (1-progress)**2;
        const x = left+particle.x+particle.dx*drift;
        const y = top+particle.y+particle.dy*drift;
        context.globalAlpha = Math.sin(progress*Math.PI);
        if (particle.sparkle) {
          context.beginPath();
          star(x,y,particle.size*2.7);
          context.stroke();
        } else {
          context.fillRect(x,y,particle.size,particle.size);
        }
      }
    }
    context.globalAlpha = 1;
    if (!reduced) requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

export function christmasMusic(button, audio) {
  let manualPause = false;
  function sync() {
    const playing = !audio.paused && !audio.error;
    const label = playing ? 'Mute Christmas music' : 'Play Christmas music';
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', label);
    button.title = label;
    button.firstElementChild.textContent = playing ? '♪' : '♪̸';
  }
  for (const event of ['playing','pause','error','ended']) audio.addEventListener(event,sync);
  function play() {
    if (!manualPause && audio.paused) void audio.play().catch(sync);
  }
  button.onclick = () => {
    manualPause = !audio.paused;
    if (manualPause) audio.pause();
    else play();
  };
  sync();
  return play;
}
