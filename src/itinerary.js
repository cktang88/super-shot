// Location IDs double as saved score keys. Change the itinerary without
// assigning old scores or replays to a different map.
export const itinerary=[0,6,3,1,7,2,4,5,8]
export const tutorial=itinerary.length

export function nextStop(level,stage,levels) {
  if(level===tutorial) return {level:itinerary[0],stage:0}
  const next=itinerary.indexOf(level)+1
  if(next<itinerary.length) return {level:itinerary[next],stage}
  if(stage+1<levels) return {level:itinerary[0],stage:stage+1}
  return null
}
