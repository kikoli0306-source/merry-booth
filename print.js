export const frames = [
  {name:'35mm Film', cols:1, paper:'#0c0b0b', ink:'#e5dbbd', title:'35 MM', accent:'film'},
  {name:'Christmas Strip', cols:1, paper:'#cc1021', ink:'#fff1de', title:'Merry Christmas', accent:'snow'},
  {name:'Vintage Strip', cols:1, paper:'#eee3ca', ink:'#46372a', title:'Photographs', accent:'rule'},
  {name:'Christmas Grid', cols:2, paper:'#bd0e20', ink:'#fff1de', title:'Merry Christmas', accent:'snow'},
  {name:'Classic Grid', cols:2, paper:'#080808', ink:'#eae5df', title:'', accent:'plain'}
];
export const filters = ['Original', 'Silver Gelatin', 'Faded Matte', 'Direct Flash', 'Cool Chrome'];

export const paperColors = [
  {name:'Default'},
  {name:'Christmas red', paper:'#cc1021', ink:'#fff1de'},
  {name:'Ballet pink', paper:'#efacc7', ink:'#38202a'},
  {name:'Hot pink', paper:'#fa58b4', ink:'#371327'},
  {name:'Ice blue', paper:'#c7dbeb', ink:'#23344a'},
  {name:'Buttercream', paper:'#eee1a7', ink:'#443b22'},
  {name:'Ink black', paper:'#101010', ink:'#f5ebe0'}
];
export const stamps = [
  {name:'None', mark:''}, {name:'Stars', mark:'✧ ✦ ✧'},
  {name:'Hearts', mark:'♡ ♥ ♡'}, {name:'Snowflakes', mark:'❄ ✧ ❄'}
];

export function cover(context, source, sw, sh, x, y, width, height) {
  const scale = Math.max(width/sw,height/sh);
  const cropW = width/scale;
  const cropH = height/scale;
  context.drawImage(source,(sw-cropW)/2,(sh-cropH)/2,cropW,cropH,x,y,width,height);
}

export async function loadImage(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function colorGrade(context, filter, x, y, width, height) {
  if (!filter) return;
  const pixels = context.getImageData(x,y,width,height);
  const data = pixels.data;
  for (let n=0;n<data.length;n+=4) {
    const r = data[n], g = data[n+1], b = data[n+2];
    const gray = .229*r+.684*g+.087*b;
    const pixel = n/4;
    const u = (pixel%width+.5)/width*2-1;
    const v = (Math.floor(pixel/width)+.5)/height*2-1;
    const edge = Math.min(1,(u*u+v*v)/2);
    const noise = (Math.imul((pixel+1997)^0x6ac690c5,0x27d4eb2d) >>> 24)/255-.5;
    if (filter === 1) {
      const silver = 12+232/(1+Math.exp(-(gray-119)/40))-edge*17+noise*14;
      data[n]=silver+2;
      data[n+1]=silver+1;
      data[n+2]=silver-2;
    } else if (filter === 2) {
      const grain = noise*12;
      data[n]=.69*r+.18*gray+33+grain;
      data[n+1]=.69*g+.18*gray+25+grain;
      data[n+2]=.69*b+.18*gray+16+grain;
    } else if (filter === 3) {
      const flash = 27*(1-edge*1.4)+noise*5;
      data[n]=(r-110)*1.23+114+flash;
      data[n+1]=(g-110)*1.17+107+flash;
      data[n+2]=(b-110)*1.12+99+flash;
    } else {
      const shadows = (1-gray/255)*20;
      data[n]=r*1.04-10+noise*6;
      data[n+1]=g*1.035+shadows*.5+noise*6;
      data[n+2]=b*1.005+shadows+9+noise*6;
    }
  }
  context.putImageData(pixels,x,y);
  if ((filter === 1 || filter === 2) && width>200) {
    context.fillStyle = filter === 1 ? '#fff9e778' : '#f4e7c45c';
    for (let i = 1; i <= 38; i++) {
      const dx = (Math.imul(i,0x5bd1e995) >>> 0)/4294967296 * (width-3);
      const dy = (Math.imul(i+143,0x27d4eb2d) >>> 0)/4294967296 * (height-3);
      context.fillRect(x+dx,y+dy,i%11===0 ? 2 : 1,i%7===0 ? 2 : 1);
    }
  }
}

function decorate(context, frame, width, height) {
  context.fillStyle = frame.ink;
  context.strokeStyle = frame.ink;
  if (frame.accent==='film') {
    for (let y=22; y<height-45; y+=30) {
      context.roundRect(7,y,8,14,2);
      context.roundRect(width-15,y,8,14,2);
    }
    context.fill();
  } else if (frame.accent !== 'plain') {
    context.lineWidth = 1;
    context.strokeRect(9,9,width-18,height-18);
  }
  context.textAlign = 'center';
  context.font = frame.accent==='film' ? '14px monospace' : 'italic 28px Georgia';
  if (frame.accent==='snow') {
    context.font = '17px serif';
    context.fillText('✦',width/2-158,height-28);
    context.fillText('✦',width/2+158,height-28);
    context.font = '49px Explora, cursive';
  }
  context.fillText(frame.title,width/2,height-30);
}

function drawPhoto(context, image, friend, x, y, width, height) {
  const panel = friend ? width/2 : width;
  if (friend) cover(context,friend,friend.naturalWidth,friend.naturalHeight,x,y,panel,height);
  cover(context,image,image.naturalWidth,image.naturalHeight,x+width-panel,y,panel,height);
}

export function filterPreviews(container, image, friend) {
  Array.from(container.children).forEach((button,index) => {
    const preview = document.createElement('canvas');
    preview.width = 120;
    preview.height = 80;
    preview.setAttribute('aria-hidden','true');
    const context = preview.getContext('2d',{willReadFrequently:true});
    drawPhoto(context,image,friend,0,0,120,80);
    colorGrade(context,index,0,0,120,80);
    button.querySelector('canvas')?.remove();
    button.prepend(preview);
  });
}

export function compose(canvas, photos, friends, frameIndex, filterIndex, paperIndex = 0, stampIndex = 0) {
  const {name, ...color} = paperColors[paperIndex];
  const frame = {...frames[frameIndex], ...color};
  const stamp = stamps[stampIndex].mark;
  const width = 480;
  const height = frame.accent === 'plain' ? 405 : 320;
  const gap = frame.cols === 1 ? 6 : 12;
  const margin = frame.accent === 'snow' ? 30 : frame.accent === 'film' ? 24 : 16;
  const bottom = (frame.accent === 'plain' ? margin : frame.accent === 'film' ? 47 : 68) + (stamp ? 32 : 0);
  canvas.width = margin*2+frame.cols*width+(frame.cols-1)*gap;
  const rows = 4/frame.cols;
  canvas.height = margin+rows*height+(rows-1)*gap+bottom;
  const context = canvas.getContext('2d', {willReadFrequently:true});
  context.fillStyle = frame.paper;
  context.fillRect(0,0,canvas.width, canvas.height);
  photos.forEach((image,i) => {
    const x = margin+(i%frame.cols)*(width+gap);
    const y = margin+Math.floor(i/frame.cols)*(height+gap);
    drawPhoto(context,image,friends[i],x,y,width,height);
    colorGrade(context,filterIndex,x,y,width,height);
  });
  decorate(context,frame,canvas.width,canvas.height);
  if (stamp) {
    context.fillStyle = frame.ink;
    context.font = '22px Georgia, serif';
    context.textAlign = 'center';
    context.fillText(stamp,canvas.width/2,canvas.height-(frame.title ? 57 : 19));
  }
}
