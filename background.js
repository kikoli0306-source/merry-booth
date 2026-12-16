import {cover} from './print.js?v=11';

export const backdrops = [
  {name:'Original'},
  {name:'Red Velvet', dark:'#220c13', light:'#79293b'},
  {name:'Blue Curtain', dark:'#1d2437', light:'#576377'},
  {name:'Ivory Curtain', dark:'#a2998f', light:'#e1d8cc'}
];

let pending;
export function prepareCutouts() {
  pending ??= (async () => {
    const directory = new URL('./assets/vision/',import.meta.url).href;
    const {ImageSegmenter, FilesetResolver} = await import(directory+'vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(directory.slice(0,-1));
    return ImageSegmenter.createFromOptions(files,{
      baseOptions:{modelAssetPath:directory+'selfie_segmenter.tflite'}, runningMode:'IMAGE',
      outputConfidenceMasks:true, outputCategoryMask:false
    });
  })().catch(error => {
    pending = undefined;
    throw error;
  });
  return pending;
}

export function makeCanvas(width,height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function copyCamera(canvas,video) {
  const context = canvas.getContext('2d',{willReadFrequently:true});
  context.save();
  context.translate(canvas.width,0);
  context.scale(-1,1);
  cover(context,video,video.videoWidth,video.videoHeight,0,0,canvas.width,canvas.height);
  context.restore();
  return context;
}

export function cutOut(canvas,segmenter,strict = true) {
  const context = canvas.getContext('2d',{willReadFrequently:true});
  return segmenter.segment(canvas, ({confidenceMasks}) => {
    const mask = confidenceMasks.at(-1);
    const values = mask.getAsFloat32Array();
    if (strict) {
      const visible = values.reduce((count,value) => count+Number(value>.5),0);
      if (visible<values.length*.015 || visible>values.length*.985) throw Error('No clear person mask');
    }
    applyMatte(context,values,mask.width,mask.height);
  });
}

// Guide the transition between foreground and background with the original camera colors.
function applyMatte(context,confidence,maskWidth,maskHeight) {
  const {width,height} = context.canvas;
  const image = context.getImageData(0,0,width,height);
  const pixels = image.data;
  const guide = makeCanvas(maskWidth,maskHeight).getContext('2d',{willReadFrequently:true});
  guide.drawImage(context.canvas,0,0,maskWidth,maskHeight);
  const colors = guide.getImageData(0,0,maskWidth,maskHeight).data;
  for (let y=0; y<height; y++) {
    const maskY = Math.max(0,(y+.5)*maskHeight/height-.5);
    const top = Math.floor(maskY);
    const bottom = Math.min(top+1,maskHeight-1);
    const down = maskY-top;
    for (let x=0; x<width; x++) {
      const maskX = Math.max(0,(x+.5)*maskWidth/width-.5);
      const left = Math.floor(maskX);
      const right = Math.min(left+1,maskWidth-1);
      const across = maskX-left;
      const a = top*maskWidth+left, b = top*maskWidth+right;
      const c = bottom*maskWidth+left, d = bottom*maskWidth+right;
      const offset = (y*width+x)*4;
      if (Math.max(confidence[a],confidence[b],confidence[c],confidence[d])<=.16) {
        pixels[offset+3] = 0;
        continue;
      }
      if (Math.min(confidence[a],confidence[b],confidence[c],confidence[d])>=.97) continue;

      let weighted = 0, weightSum = 0;
      for (let corner=0; corner<4; corner++) {
        const index = corner===0 ? a : corner===1 ? b : corner===2 ? c : d;
        const spatial = (corner%2 ? across : 1-across)*(corner>=2 ? down : 1-down);
        const sample = index*4;
        const difference = (Math.abs(colors[sample]-pixels[offset]) +
          Math.abs(colors[sample+1]-pixels[offset+1]) + Math.abs(colors[sample+2]-pixels[offset+2]))/3;
        const weight = spatial/(1+(difference/24)**2);
        weighted += weight*confidence[index];
        weightSum += weight;
      }
      const alpha = Math.min(1,Math.max(0,(weighted/weightSum-.16)/.76));
      pixels[offset+3] = 255*alpha*alpha*(3-2*alpha);
      if (alpha>0) removeLightSpill(pixels,offset,colors,confidence,a,b,c,d,alpha);
    }
  }
  context.putImageData(image,0,0);
}

function removeLightSpill(pixels,offset,colors,confidence,a,b,c,d,alpha) {
  let foreground = -1;
  let foregroundDistance = Infinity;
  let background = -1;
  for (const index of [a,b,c,d]) {
    const sample = index*4;
    if (confidence[index]>=.88) {
      const distance = Math.abs(colors[sample]-pixels[offset]) +
        Math.abs(colors[sample+1]-pixels[offset+1]) + Math.abs(colors[sample+2]-pixels[offset+2]);
      if (distance<foregroundDistance) {
        foreground = sample;
        foregroundDistance = distance;
      }
    } else if (confidence[index]<=.28 && (background<0 || brightness(colors,sample)>brightness(colors,background))) {
      background = sample;
    }
  }
  if (foreground<0 || background<0) return;
  const light = brightness(pixels,offset);
  const inside = brightness(colors,foreground);
  const outside = brightness(colors,background);
  if (outside-inside<38 || light-inside<12) return;
  const spill = Math.min(1,(light-inside-12)/(outside-inside-12));
  const correction = Math.min(.94,spill*(1.23-.35*alpha));
  for (let channel=0; channel<3; channel++) {
    pixels[offset+channel] += correction*(colors[foreground+channel]-pixels[offset+channel]);
  }
  // Keeping less of an almost-background pixel avoids an opaque rim after compositing.
  pixels[offset+3] *= 1-.77*spill*spill;
}

function brightness(pixels,offset) {
  return .21*pixels[offset]+.72*pixels[offset+1]+.07*pixels[offset+2];
}

const curtainCache = new WeakMap();
function drawCurtain(canvas,index) {
  const cached = curtainCache.get(canvas);
  if (cached?.index===index) return cached.curtain;
  const {width,height} = canvas;
  const curtain = makeCanvas(width,height);
  const context = curtain.getContext('2d');
  const {dark,light} = backdrops[index];
  context.fillStyle = dark;
  context.fillRect(0,0,width,height);
  const folds = [.06,.13,.105,.14,.09,.125,.10,.13,.12];
  let seam = 0;
  folds.forEach((fraction,i) => {
    const fold = fraction*width;
    const shade = context.createLinearGradient(seam,0,seam+fold,0);
    shade.addColorStop(0,dark);
    shade.addColorStop(.18+i%3*.065,light);
    shade.addColorStop(.78,light);
    shade.addColorStop(1,dark);
    context.fillStyle = shade;
    context.fillRect(Math.floor(seam),0,Math.ceil(fold)+1,height);
    seam += fold;
  });
  const cloth = context.getImageData(0,0,width,height);
  for (let i=0;i<cloth.data.length;i+=4) {
    const x = (i/4)%width;
    const y = Math.floor(i/(width*4));
    const grain = ((Math.imul(i^0x6b4f3349,0x45d9f3b)>>>24)/255-.5)*10;
    const threads = (x%3===0 && y%2===0) ? 3 : -1;
    for (let channel=0;channel<3;channel++) cloth.data[i+channel] += grain+threads;
  }
  context.putImageData(cloth,0,0);
  const vignette = context.createRadialGradient(width*.5,height*.41,height*.1,width*.5,height*.5,width*.64);
  vignette.addColorStop(0,'#ffebd919');
  vignette.addColorStop(1,index===3 ? '#0003' : '#0008');
  context.fillStyle = vignette;
  context.fillRect(0,0,width,height);
  curtainCache.set(canvas,{index,curtain});
  return curtain;
}

export function drawPortrait(canvas,index,person,friend) {
  const context = canvas.getContext('2d');
  const {width,height} = canvas;
  context.drawImage(drawCurtain(canvas,index),0,0);
  if (friend) context.drawImage(friend,0,0,width,height);
  if (person) context.drawImage(person,0,0,width,height);
}

// Older invitations contain a narrow portrait. Place it on a transparent full-size frame.
export function expandLegacyPortrait(image) {
  const portrait = makeCanvas(480,320);
  const context = portrait.getContext('2d');
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const scale = Math.min(portrait.width/width,portrait.height/height);
  const left = (portrait.width-width*scale)/2;
  const right = left+width*scale;
  context.drawImage(image,left,(portrait.height-height*scale)/2,width*scale,height*scale);
  if (left>0) {
    const feather = 8;
    const edge = context.createLinearGradient(left,0,right,0);
    edge.addColorStop(0,'#0000');
    edge.addColorStop(feather/(right-left),'#000');
    edge.addColorStop(1-feather/(right-left),'#000');
    edge.addColorStop(1,'#0000');
    context.globalCompositeOperation = 'destination-in';
    context.fillStyle = edge;
    context.fillRect(0,0,portrait.width,portrait.height);
    context.globalCompositeOperation = 'source-over';
  }
  return portrait;
}
