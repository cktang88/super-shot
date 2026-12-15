import { Matrix4, PerspectiveCamera } from 'three/webgpu'
import { Fn, abs, dot, getViewPosition, interleavedGradientNoise,
  max, min, mix, pass, screenCoordinate, smoothstep, uv, vec2, vec3 } from 'three/tsl'

// Reflect the camera in the ground plane. Negating camera-space Y as
// well keeps winding intact and allows ordinary back-face culling. All
// six tiled floors are single-sided and disappear from underneath.
const flip=new Matrix4().makeScale(1,-1,1)
export function reflectCamera(camera,mirror) {
  mirror.matrixWorld.copy(camera.matrixWorld).premultiply(flip).multiply(flip)
  mirror.matrixWorld.decompose(mirror.position,mirror.quaternion,mirror.scale)
  mirror.coordinateSystem=camera.coordinateSystem
  mirror.projectionMatrix.copy(camera.projectionMatrix)
  mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
  mirror.near=camera.near
  mirror.far=camera.far
  mirror.updateMatrixWorld()
}

export function floorMirror(scene,quality,keep) {
  const camera=new PerspectiveCamera()
  const view=keep(pass(scene,camera,{samples:0}))
  view.setResolutionScale({high:.62,medium:.42,low:.28}[quality])
  const reflected=view.getTextureNode()
  return {camera,combine:(shade,depth,data)=>Fn(()=>{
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
    const coord=vec2(uv().x,uv().y.oneMinus())
      .add(vec2(split.mul(.0036),grain.sub(.5).mul(.0011)))
    const mirror=reflected.sample(coord).rgb.toVar()
    const red=smoothstep(.06,.35,mirror.r.sub(max(mirror.g,mirror.b).mul(2)))
    const fleck=smoothstep(.15,.32,scratch).mul(.41).add(.59)
    const amount=mix(.255,.92,red).mul(light).mul(fleck)
    const polish=mix(shade,shade.mul(1.23),light)
    const wash=mix(polish,min(mirror,1),amount)
    return wash
  })()}
}
