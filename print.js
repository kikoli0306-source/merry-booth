export const frames = [
  {name:'35mm Film', cols:1, paper:'#0c0b0b', ink:'#e5dbbd', title:'35 MM', accent:'film'},
  {name:'Christmas Strip', cols:1, paper:'#9f2830', ink:'#f6eddf', title:'Merry Christmas', accent:'snow'},
  {name:'Vintage Strip', cols:1, paper:'#eee3ca', ink:'#46372a', title:'Photographs', accent:'rule'},
  {name:'Christmas Grid', cols:2, paper:'#9f2830', ink:'#f6eddf', title:'Merry Christmas', accent:'snow'},
  {name:'Classic Grid', cols:2, paper:'#080808', ink:'#eae5df', title:'', accent:'plain'}
];
export const filters = ['Soft Pearl', 'Silver Gelatin', 'Amber Film', 'Direct Flash', 'Midnight Chrome'];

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
  const pixels = context.getImageData(x,y,width,height);
  const data = pixels.data;
  for (let n=0; n<data.length; n+=4) {
    const r = data[n], g = data[n+1], b = data[n+2];
    const luma = .23*r + .68*g + .09*b;
    const pixel = n/4;
    const u = (pixel%width+.5)/width*2-1;
    const v = (Math.floor(pixel/width)+.5)/height*2-1;
    const edge = (u*u+v*v)/2;
    const tone = luma/255;
    const middle = 4*tone*(1-tone);
    const grain = ((Math.imul((pixel+1997)^0x6ac690c5,0x27d4eb2d) >>> 24)/255-.5)*middle;
    let light, saturation, red, blue;
    switch (filter) {
      case 0:
        light = 11+luma*.93+8*middle;
        saturation = .76;
        red = 3*middle;
        blue = 4*middle;
        break;
      case 1:
        light = 5+247/(1+Math.exp(-(luma-116)/34))-20*edge+grain*18;
        saturation = 0;
        red = 4*middle;
        blue = -5*middle;
        break;
      case 2:
        light = 8+luma*.91+15*middle-8*edge+grain*13;
        saturation = .66;
        red = 13*middle;
        blue = -21*middle;
        break;
      case 3:
        light = luma+18*middle-20*edge*(1-tone)+grain*6;
        saturation = 1.16;
        red = 7*middle;
        blue = 1-11*middle;
        break;
      default:
        light = 6+luma*.95-17*middle-14*edge+grain*9;
        saturation = .81;
        red = -8*(1-tone);
        blue = 23*(1-tone);
    }
    data[n] = light+saturation*(r-luma)+red;
    data[n+1] = light+saturation*(g-luma)+blue*.22;
    data[n+2] = light+saturation*(b-luma)+blue;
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
  }
  context.textAlign = 'center';
  context.font = frame.accent==='film' ? '12px monospace' : 'italic 24px Georgia';
  const baseline = frame.accent==='film' ? height-23 : height-24;
  context.fillText(frame.title,width/2,baseline);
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

export function compose(canvas, photos, friends, frameIndex, filterIndex, stampIndex = 0) {
  const frame = frames[frameIndex];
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
