export const frames = [
  {name:'35mm Film', cols:1, paper:'#0c0b0b', ink:'#e5dbbd', title:'35 MM', accent:'film'},
  {name:'Christmas Strip', cols:1, paper:'#9f2830', ink:'#f6eddf', title:'Merry Christmas', accent:'snow'},
  {name:'Vintage Strip', cols:1, paper:'#eee3ca', ink:'#46372a', title:'Photographs', accent:'rule'},
  {name:'Christmas Grid', cols:2, paper:'#9f2830', ink:'#f6eddf', title:'Merry Christmas', accent:'snow'},
  {name:'Classic Grid', cols:2, paper:'#080808', ink:'#eae5df', title:'', accent:'plain'},
  {name:'Chrome Strip', cols:1, paper:'#c2c7ce', ink:'#271e38', title:'', accent:'chrome'}
];
export const filters = ['Pink Gloss', 'Silver Print', 'Amber Film', 'Party Flash', 'Purple Chrome'];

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
    let light, saturation, red, blue, greenShift = 0;
    switch (filter) {
      case 0:
        light = 7+luma*.94+22*middle-10*edge;
        saturation = 1.02;
        red = 29*middle;
        blue = 13*middle;
        greenShift = -15*middle;
        break;
      case 1:
        light = 6+246/(1+Math.exp(-(luma-111)/36))-12*edge+grain*20;
        saturation = 0;
        red = 6*middle;
        blue = -9*middle;
        break;
      case 2:
        light = 9+luma*.9+22*middle-14*edge+grain*31;
        saturation = .76;
        red = 24*middle;
        blue = -31*middle;
        greenShift = 8*middle;
        break;
      case 3:
        light = luma+34*middle-31*edge*(1-tone)+grain*14;
        saturation = 1.29;
        red = 13*middle;
        blue = 28*(1-tone)**2-17*middle;
        break;
      default:
        light = 4+luma*.94-15*middle-17*edge+grain*15;
        saturation = .94;
        red = 21*middle;
        blue = 42*(1-tone)+10*middle;
        greenShift = -22*middle;
    }
    const contrast = (2*tone-1)*middle;
    light += (filter===1 ? 9 : 23)*contrast;
    light -= (filter===1 ? 3 : 8)*(1-tone)**2;
    data[n] = light+saturation*(r-luma)+red;
    data[n+1] = light+saturation*(g-luma)+blue*.22+greenShift;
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
  context.textAlign = 'center';
  context.font = frame.accent==='film' ? '12px monospace' : 'italic 24px Georgia';
  const baseline = frame.accent==='film' ? height-23 : height-24;
  context.fillText(frame.title,width/2,baseline);
}

function drawPhoto(context, image, friend, x, y, width, height) {
  const panel = friend ? width/2 : width;
  if (friend) cover(context,friend,friend.naturalWidth || friend.width,friend.naturalHeight || friend.height,x,y,panel,height);
  cover(context,image,image.naturalWidth || image.width,image.naturalHeight || image.height,x+width-panel,y,panel,height);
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

function chromePaper(context,width,height) {
  const foil = context.createLinearGradient(0,0,width,height*.34);
  foil.addColorStop(0,'#e6e0f0');
  foil.addColorStop(.22,'#b0a8c5');
  foil.addColorStop(.43,'#f7f8fc');
  foil.addColorStop(.62,'#999ab3');
  foil.addColorStop(.8,'#e4ceea');
  foil.addColorStop(1,'#a9a9bf');
  context.fillStyle = foil;
  context.fillRect(0,0,width,height);
}

export function photoRegions(frameIndex,sharedFrame) {
  const frame = frames[frameIndex];
  const width = 480;
  const height = frame.accent === 'plain' && !sharedFrame ? 405 : 320;
  const gap = frame.cols === 1 ? 6 : 12;
  const margin = frame.accent === 'snow' ? 30 : frame.accent === 'film' ? 12 : 16;
  return Array.from({length:4},(_,index) => ({
    x:margin+(index%frame.cols)*(width+gap),
    y:margin+Math.floor(index/frame.cols)*(height+gap),
    width,height
  }));
}

export function drawStickers(canvas,regions,stickers) {
  const context = canvas.getContext('2d');
  context.save();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const {photo,x,y,emoji,size,angle} of stickers) {
    const tile = regions[photo];
    context.save();
    context.beginPath();
    context.rect(tile.x,tile.y,tile.width,tile.height);
    context.clip();
    context.translate(tile.x+x*tile.width,tile.y+y*tile.height);
    context.rotate(angle*Math.PI/180);
    context.font = size+'px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    context.fillText(emoji,0,0);
    context.restore();
  }
  context.restore();
}

export function compose(canvas, photos, friends, frameIndex, filterIndex, stampIndex = 0, sharedFrame = false) {
  const frame = frames[frameIndex];
  const stamp = stamps[stampIndex];
  const regions = photoRegions(frameIndex,sharedFrame);
  const first = regions[0], last = regions.at(-1);
  const bottom = (frame.accent === 'plain' ? first.x : frame.accent === 'film' ? 47 : 68) + (stamp.mark ? 32 : 0);
  canvas.width = last.x+last.width+first.x;
  canvas.height = last.y+last.height+bottom;
  const context = canvas.getContext('2d', {willReadFrequently:true});
  context.fillStyle = frame.paper;
  context.fillRect(0,0,canvas.width, canvas.height);
  if (frame.accent==='chrome') chromePaper(context,canvas.width,canvas.height);
  photos.forEach((image,i) => {
    const {x,y,width,height} = regions[i];
    drawPhoto(context,image,friends[i],x,y,width,height);
    colorGrade(context,filterIndex,x,y,width,height);
  });
  decorate(context,frame,canvas.width,canvas.height);
  if (stamp.mark) {
    context.fillStyle = frame.ink;
    context.font = '22px Georgia, serif';
    context.textAlign = 'center';
    context.fillText(stamp.mark,canvas.width/2,canvas.height-(frame.title ? 57 : 19));
  }
}
