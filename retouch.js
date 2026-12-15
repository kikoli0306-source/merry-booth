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

  const radiusX = halfWidth*.84;
  const radiusY = lowerHeight*.56;
  const centerY = noseY+lowerHeight*.11;
  const startX = Math.max(1,Math.floor(noseX-radiusX));
  const endX = Math.min(width-2,Math.ceil(noseX+radiusX));
  const startY = Math.max(1,Math.floor(centerY-radiusY));
  const endY = Math.min(height-2,Math.ceil(centerY+radiusY));
  const row = width*4;
  for (let y=startY; y<=endY; y++) {
    for (let x=startX; x<=endX; x++) {
      const dx = Math.abs(x-noseX);
      if (dx<halfWidth*.36 && y>noseY+lowerHeight*.19) continue;
      const cheek = 1-(dx/radiusX)**2-((y-centerY)/radiusY)**2;
      if (cheek<=0) continue;
      const weight = .23*cheek;
      for (let channel=0; channel<3; channel++) {
        const index = (y*width+x)*4+channel;
        const original = input[index];
        const average = (input[index-4]+input[index+4]+input[index-row]+input[index+row])/4;
        const difference = average-original;
        if (Math.abs(difference)<19) output[index] = original+weight*difference;
      }
    }
  }
  context.putImageData(edited,0,0);
}
