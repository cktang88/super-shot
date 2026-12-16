import { Matrix4, PerspectiveCamera } from 'three/webgpu'
import { Fn, abs, dot, getViewPosition, interleavedGradientNoise,
  max, min, mix, pass, screenCoordinate, smoothstep, uv, vec2, vec3 } from 'three/tsl'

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
  view.setResolutionScale({high:.62,medium:.42,low:.28}[quality])
  const reflected=view.getTextureNode()
  const mirroredDepth=view.getTextureNode('depth')
  const overscan=1.31
  return {camera,overscan,combine:(shade,depth,data)=>Fn(()=>{
    const p=getViewPosition(uv(),depth.r,data.inverse)
    const elevation=dot(p,data.up).add(data.height)
    const floor=smoothstep(.002,.018,abs(elevation)).oneMinus()
    const luma=c=>dot(c,vec3(.25,.63,.12))
    const light=smoothstep(.115,.46,luma(shade)).mul(floor)
    // Short, broken streaks follow the polish. Preserve a clear contact
    // at the feet, with narrow offsets on successive horizontal strokes.
    const row=screenCoordinate.mul(vec2(.026,.73)).floor()
    const grain=interleavedGradientNoise(row)
    const scratch=interleavedGradientNoise(row.yx.mul(vec2(1,.12)).floor())
    const split=grain.add(scratch).sub(1)
    const coord=vec2(uv().x,uv().y.oneMinus()).sub(.5).div(overscan).add(.5)
      .add(vec2(split.mul(data.weather.y.mul(.0021).add(.0024)),grain.sub(.5).mul(.0011)))
    const mirror=reflected.sample(coord).rgb.toVar()
    // Drag a little wet vermilion through the reflected dark folds. The
    // overscan lets us follow the suit just beyond the bottom of the frame.
    const pigment=c=>smoothstep(.021,.23,c.r.sub(max(c.g,c.b).mul(2)))
    const stride=vec2(0,grain.mul(.014).add(.037).negate())
    const trace=max(pigment(reflected.sample(coord.add(stride)).rgb),
      pigment(reflected.sample(coord.add(stride.mul(2))).rgb))
    const stroke=trace.mul(smoothstep(.034,.37,luma(mirror)).oneMinus())
    const red=max(pigment(mirror),stroke)
    mirror.assign(mix(mirror,vec3(.82,.012,.002),red.mul(.74)))
    const fleck=smoothstep(.15,.32,scratch).mul(.23).add(.77)
    // A dark sole or the foot of a wall touches its reflected image. As
    // those surfaces recede underneath the floor, expose more paper.
    const z=mix(data.planes.x,data.planes.y,mirroredDepth.sample(coord).r).reciprocal()
    const gap=abs(z.add(p.z))
    const contact=smoothstep(.025,1.42,gap).oneMinus().mul(.69)
    const amount=max(mix(data.weather.y.mul(.17).add(.43),.99,red),contact.add(.26)).mul(light).mul(fleck)
    const polish=mix(shade,shade.mul(1.23),light)
    const wash=mix(polish,min(mirror,1),mix(amount,light.mul(.985),red.mul(fleck).mul(light)))
    return wash
  })()}
}
