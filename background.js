import {cover} from './print.js?v=9';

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
  const {width,height} = canvas;
  return segmenter.segment(canvas, ({confidenceMasks}) => {
    const mask = confidenceMasks.at(-1);
    const values = mask.getAsFloat32Array();
    const alpha = makeCanvas(mask.width,mask.height);
    const alphaContext = alpha.getContext('2d');
    const pixels = alphaContext.createImageData(mask.width,mask.height);
    let visible = 0;
    for (let i=0;i<values.length;i++) {
      const amount = Math.min(1,Math.max(0,(values[i]-.23)/.55));
      pixels.data[i*4+3] = 255*amount*amount*(3-2*amount);
      if (amount>.5) visible++;
    }
    if (strict && (visible<values.length*.015 || visible>values.length*.985)) {
      throw Error('No clear person mask');
    }
    alphaContext.putImageData(pixels,0,0);
    context.save();
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(alpha,0,0,width,height);
    context.restore();
  });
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

export function drawPortrait(canvas,index,person,friend,duo=false) {
  const context = canvas.getContext('2d');
  const {width,height} = canvas;
  context.drawImage(drawCurtain(canvas,index),0,0);
  if (!duo) {
    if (person) context.drawImage(person,0,0,width,height);
    return;
  }
  // The cutouts overlap on one canvas, with room for both faces around the center.
  const draw = (image,center) => {
    if (!image) return;
    const personWidth = (image.naturalWidth || image.width)/(image.naturalHeight || image.height)*height;
    context.drawImage(image,width*center-personWidth/2,0,personWidth,height);
  };
  draw(friend,.29);
  draw(person,.71);
}
