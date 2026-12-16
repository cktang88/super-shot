// Central differences in the repeating scan, before filtering. Signed slopes
// occupy RG. The B channel preserves the source height.
// A canvas starts at top left, so positive texture V points to the row above.
export function packRelief(pixels,width,height,channel) {
  const field=new Uint8Array(width*height)
  for (let i=0;i<field.length;i++) field[i]=pixels[i*4+channel]
  for (let y=0;y<height;y++) {
    const up=((y+height-1)%height)*width, down=((y+1)%height)*width
    for (let x=0;x<width;x++) {
      const i=y*width+x, j=i*4
      const dx=field[y*width+(x+1)%width]-field[y*width+(x+width-1)%width]
      const dy=field[up+x]-field[down+x]
      pixels[j]=128+dx*.5
      pixels[j+1]=128+dy*.5
      pixels[j+2]=field[i]
      pixels[j+3]=255
    }
  }
}

const prepared=new WeakMap()
export function reliefSource(image,channel) {
  if (prepared.has(image)) return prepared.get(image)
  const canvas=document.createElement('canvas')
  canvas.width=image.naturalWidth
  canvas.height=image.naturalHeight
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  const data=ctx.getImageData(0,0,canvas.width,canvas.height)
  packRelief(data.data,canvas.width,canvas.height,channel)
  ctx.putImageData(data,0,0)
  prepared.set(image,canvas)
  return canvas
}
