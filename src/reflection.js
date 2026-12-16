import { Matrix4, PerspectiveCamera } from 'three/webgpu'
import { pigment } from './atmosphere.js'
import { Fn, abs, dot, getViewPosition,
  max, min, mix, pass, smoothstep, texture, uv, vec2, vec3, vec4 } from 'three/tsl'

// Reflect the camera in the ground plane. Negating camera-space Y as
// well keeps winding intact and allows ordinary back-face culling. All
// six tiled floors are single-sided and disappear from underneath.
const flip=new Matrix4().makeScale(1,-1,1)
export function reflectCamera(camera,mirror,overscan=1) {
  mirror.matrixWorld.copy(camera.matrixWorld).premultiply(flip).multiply(flip)
  mirror.matrixWorld.decompose(mirror.position,mirror.quaternion,mirror.scale)
  // A backend may rebuild the projection when it switches coordinate
  // systems on its first render. Keep the lens parameters in sync too.
  mirror.fov=camera.fov
  mirror.zoom=camera.zoom/overscan
  mirror.aspect=camera.aspect
  mirror.coordinateSystem=camera.coordinateSystem
  mirror.projectionMatrix.copy(camera.projectionMatrix)
  mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
  mirror.near=camera.near
  mirror.far=camera.far
  if (overscan!==1) mirror.updateProjectionMatrix()
  mirror.updateMatrixWorld()
}

export function floorMirror(scene,quality,keep,format) {
  const camera=new PerspectiveCamera()
  const view=keep(pass(scene,camera,format))
  const scale={high:.62,medium:.46,low:.34}[quality]
  view.setResolutionScale(scale)
  const polishMap=texture(pigment())
  const reflected=view.getTextureNode()
  const mirroredDepth=view.getTextureNode('depth')
  const overscan=1.31
  return {camera,overscan,combine:(shade,depth,data)=>Fn(()=>{
    const p=getViewPosition(uv(),depth.r,data.inverse)
    const elevation=dot(p,data.up).add(data.height)
    const floor=smoothstep(.002,.018,abs(elevation)).oneMinus()
    const luma=c=>dot(c,vec3(.25,.63,.12))
    const light=smoothstep(.115,.46,luma(shade)).mul(floor)
    // Keep the broken brushwork on the tile, even during a slow pan.
    // The mip chain integrates scratches that become narrower than a pixel.
    const tile=data.world.mul(vec4(p,1)).xz
    const grain=polishMap.sample(tile.mul(vec2(.11,.96))).b
    const scratch=polishMap.sample(tile.mul(vec2(.16,.58))).g
    const split=grain.add(scratch).sub(1)
    const coord=vec2(uv().x,uv().y.oneMinus()).sub(.5).div(overscan).add(.5)
      .add(vec2(split.mul(data.weather.y.mul(.0017).add(.0021)),grain.sub(.5).mul(.0008))).toVar()
    // Filter the reduced-resolution reflection before extracting ink.
    // A highlight crossing a texel should not flip the whole stroke red.
    const step=data.pixel.mul(vec2(.38,.23)).div(scale)
    const offset=vec2(step.x,step.y.negate())
    const read=d=>reflected.sample(coord.add(d)).rgb
    const mirror=read(step).add(read(step.negate())).add(read(offset))
      .add(read(offset.negate())).mul(.25).toVar()
    // Drag the two wet spot inks through the reflected dark folds. The
    // overscan lets us follow the suit just beyond the bottom of the frame.
    const spot=c=>smoothstep(.035,.33,vec2(c.r.sub(max(c.g,c.b).mul(2)),
      c.b.sub(max(c.r,c.g).mul(2))))
    // Extend broad strokes only. Isolated texels previously repeated at
    // two distant offsets, leaving a dotted trail behind a moving glint.
    const stride=vec2(0,grain.mul(.006).add(.009).negate())
    const reach=vec2(step.x.mul(1.6),0)
    const adjacent=read(stride.add(reach)).add(read(stride.sub(reach))).mul(.5)
    const stroke=spot(adjacent).mul(.64).mul(smoothstep(.034,.37,luma(mirror)).oneMinus())
    const dyes=max(spot(mirror),stroke).toVar()
    const strength=max(dyes.x,dyes.y)
    const dye=mix(vec3(.82,.012,.002),vec3(.006,.094,.84),smoothstep(-.06,.06,dyes.y.sub(dyes.x)))
    mirror.assign(mix(mirror,dye,strength.mul(.74)))
    const fleck=smoothstep(.30,.61,scratch).mul(.14).add(.86)
    // A dark sole or the foot of a wall touches its reflected image. As
    // those surfaces recede underneath the floor, expose more paper.
    const z=mix(data.planes.x,data.planes.y,mirroredDepth.sample(coord).r).reciprocal()
    const gap=abs(z.add(p.z))
    const contact=smoothstep(.025,1.42,gap).oneMinus().mul(.69)
    const amount=max(mix(data.weather.y.mul(.17).add(.43),.99,strength),contact.add(.26)).mul(light).mul(fleck)
    const polish=mix(shade,shade.mul(1.23),light)
    const wash=mix(polish,min(mirror,1),mix(amount,light.mul(.985),strength.mul(fleck).mul(light)))
    return wash
  })()}
}
