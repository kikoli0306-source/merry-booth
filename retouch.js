const library = new URL('./assets/vision/',import.meta.url).href;
let detector;

export function prepareRetouch() {
  detector ??= (async () => {
    const {FaceLandmarker, FilesetResolver} = await import(library+'vision_bundle.mjs');
    const files = await FilesetResolver.forVisionTasks(library.slice(0,-1));
    return FaceLandmarker.createFromOptions(files, {
      baseOptions:{modelAssetPath:library+'face_landmarker.task'}, runningMode:'IMAGE', numFaces:1
    });
  })().catch(() => null);
  return detector;
}

export function retouch(context, face) {
  if (!face?.length) return;
  const {width,height} = context.canvas;
  const original = context.getImageData(0,0,width,height);
  const edited = context.createImageData(width,height);
  const input = original.data;
  const output = edited.data;
  output.set(input);

  const point = (a,b=a) => [
    (face[a].x+face[b].x)*width/2, (face[a].y+face[b].y)*height/2
  ];
  const [noseX,noseY] = point(1);
  const [leftFace] = point(234);
  const [rightFace] = point(454);
  const [,chinY] = point(152);
  const halfWidth = Math.abs(rightFace-leftFace)/2;
  const lowerHeight = chinY-noseY;
  if (halfWidth < 15 || lowerHeight < 12) return;

  const eyes = [point(33,133), point(263,362)];
  const radius = halfWidth*.28;
  const startX = Math.max(1, Math.floor(noseX-halfWidth*1.5));
  const endX = Math.min(width-2, Math.ceil(noseX+halfWidth*1.5));
  const startY = Math.max(1,Math.floor(Math.min(eyes[0][1],eyes[1][1])-radius));
  const endY = Math.min(height-2,Math.ceil(chinY+lowerHeight*.3));
  for (let y=startY; y<=endY; y++) {
    for (let x=startX; x<=endX; x++) {
      const jaw = Math.max(0,1-((y-noseY-lowerHeight*.52)/(lowerHeight*.7))**2-((x-noseX)/(halfWidth*1.46))**2);
      let sourceX = x+(x-noseX)*.027*jaw**2;
      let sourceY = y;
      let nearEye = false;
      for (const [ex,ey] of eyes) {
        const influence = Math.max(0,1-((x-ex)**2+(y-ey)**2)/radius**2);
        nearEye ||= influence > .03;
        sourceX -= (x-ex)*.032*influence**2;
        sourceY -= (y-ey)*.032*influence**2;
      }

      const px = Math.min(width-2,Math.max(0,sourceX));
      const py = Math.min(height-2,Math.max(0,sourceY));
      const ix = Math.floor(px), iy = Math.floor(py);
      const dx = px-ix, dy = py-iy;
      const index = (iy*width+ix)*4;
      const edge = width*4;
      const out = (y*width+x)*4;
      const cheek = ((x-noseX)/(halfWidth*.92))**2+((y-noseY-lowerHeight*.1)/(lowerHeight*.67))**2;
      const smooth = nearEye || (Math.abs(x-noseX)<halfWidth*.36 && y>noseY+lowerHeight*.19)
        ? 0 : .23*Math.max(0,1-cheek);
      for (let channel=0; channel<3; channel++) {
        const j = index+channel;
        const top = input[j]*(1-dx)+input[j+4]*dx;
        const bottom = input[j+edge]*(1-dx)+input[j+edge+4]*dx;
        const sharp = top*(1-dy)+bottom*dy;
        const target = out+channel;
        const average = (input[target-4]+input[target+4]+input[target-edge]+input[target+edge])/4;
        const gentle = Math.abs(average-sharp)<19 ? smooth : smooth*.15;
        output[target] = sharp*(1-gentle)+average*gentle;
      }
    }
  }
  context.putImageData(edited,0,0);
}

// A soft, face-shaped lift emulates a head-on flash without raising the backdrop.
export function lightFace(context,face) {
  if (!face?.length) return;
  const {width,height} = context.canvas;
  const center = face[1];
  const radiusX = Math.abs(face[454].x-face[234].x)*width*.65;
  const radiusY = Math.abs(face[152].y-face[10].y)*height*.68;
  if (radiusX<4 || radiusY<4) return;
  context.save();
  context.translate(center.x*width,center.y*height);
  context.scale(radiusX,radiusY);
  const flash = context.createRadialGradient(0,0,0,0,0,1);
  flash.addColorStop(0,'#fff2e144');
  flash.addColorStop(.56,'#fff2e12b');
  flash.addColorStop(1,'#fff2e100');
  context.globalCompositeOperation = 'screen';
  context.fillStyle = flash;
  context.fillRect(-1,-1,2,2);
  context.restore();
}
