const maxFileLength = 1_050_000;

export function invitationFile(payload) {
  return JSON.stringify({type:'photo-booth-invitation',payload});
}

export function readInvitationFile(text) {
  if (text.length>maxFileLength) throw Error('Invalid invitation size');
  const file = JSON.parse(text);
  if (file.type!=='photo-booth-invitation' || typeof file.payload!=='string' ||
      !file.payload.startsWith('v6.')) throw Error('Invalid invitation file');
  return file.payload;
}
