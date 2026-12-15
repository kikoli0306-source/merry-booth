export const frames = [
  {name:'35mm Film', cols:1, paper:'#161515', ink:'#e5dbbd', title:'MERRY BOOTH  /  35 MM', accent:'film'},
  {name:'Christmas Strip', cols:1, paper:'#751e26', ink:'#f5e9d3', title:'Merry Christmas', accent:'snow'},
  {name:'Vintage Strip', cols:1, paper:'#eee3ca', ink:'#46372a', title:'Merry Booth · Photographs', accent:'rule'},
  {name:'Christmas Grid', cols:2, paper:'#22392e', ink:'#f3e6c9', title:'Merry Christmas', accent:'snow'},
  {name:'Classic Grid', cols:2, paper:'#eeeae4', ink:'#292725', title:'Merry Booth', accent:'rule'}
];
export const filters = ['Original', 'Silver B&W', 'Vintage', 'Warm Glow', 'Winter Cool'];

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
    const r=data[n], g=data[n+1], b=data[n+2];
    const gray=.2126*r+.7152*g+.0722*b;
    switch (filter) {
      case 1: data[n]=data[n+1]=data[n+2]=(gray-128)*1.16+128; break;
      case 2: data[n]=.64*r+.36*gray+12; data[n+1]=.64*g+.36*gray+5; data[n+2]=.64*b+.36*gray-7; break;
      case 3: data[n]=r*1.055+5; data[n+1]=g*1.014+2; data[n+2]=b*.94; break;
      case 4: data[n]=r*.94; data[n+1]=g*1.016+2; data[n+2]=b*1.06+5; break;
    }
  }
  context.putImageData(pixels,x,y);
}

function decorate(context, frame, width, height) {
  context.fillStyle = frame.ink;
  context.strokeStyle = frame.ink;
  if (frame.accent==='film') {
    for (let y=22; y<height-66; y+=35) {
      context.roundRect(9,y,10,17,2);
      context.roundRect(width-19,y,10,17,2);
    }
    context.fill();
  } else {
    context.lineWidth = 1;
    context.strokeRect(9,9,width-18,height-18);
  }
  context.textAlign = 'center';
  context.font = frame.accent==='film' ? '14px monospace' : 'italic 28px Georgia';
  if (frame.accent==='snow') {
    context.font = '17px serif';
    context.fillText('✦',37,height-30);
    context.fillText('✦',width-37,height-30);
    context.font = 'italic 30px Georgia';
  }
  context.fillText(frame.title,width/2,height-30);
}

export function compose(canvas, photos, friends, frameIndex, filterIndex) {
  const frame = frames[frameIndex];
  const width = 480, height = 320, gap = 10, margin = 30, bottom = 68;
  canvas.width = margin*2+frame.cols*width+(frame.cols-1)*gap;
  const rows = 4/frame.cols;
  canvas.height = margin+rows*height+(rows-1)*gap+bottom;
  const context = canvas.getContext('2d', {willReadFrequently:true});
  context.fillStyle = frame.paper;
  context.fillRect(0,0,canvas.width, canvas.height);
  photos.forEach((image,i) => {
    const x = margin+(i%frame.cols)*(width+gap);
    const y = margin+Math.floor(i/frame.cols)*(height+gap);
    const left = friends[i];
    const panel = left ? width/2 : width;
    if (left) cover(context,left,left.naturalWidth,left.naturalHeight,x,y,panel,height);
    cover(context,image,image.naturalWidth,image.naturalHeight,x+width-panel,y,panel,height);
    colorGrade(context,filterIndex,x,y,width,height);
  });
  decorate(context,frame,canvas.width,canvas.height);
}
