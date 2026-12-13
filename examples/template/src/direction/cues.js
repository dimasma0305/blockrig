// The last two steps let the stride run through the cut on a retimed shot.
export function openingContacts(duration){
  const halfBeat=30/94;
  return Array.from({length:3+Math.ceil(duration/halfBeat)},(_,i)=>i*halfBeat);
}
