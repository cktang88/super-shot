import { Matrix4, Quaternion, Vector3, MathUtils } from 'three/webgpu'

const origin=new Vector3()
const normal=new Vector3(0,1,0)
const axle=new Vector3(0,0,1)
const tumble=new Vector3(-1,.23,.27).normalize()

// Track the artwork in the simulation's time domain. The blade's long
// axis is local -Z. The disc is cut in XY and spins about its local Z.
// Parallel transport keeps the bank continuous even on a near-vertical
// return, where deriving a fresh frame from world up would flip it.
export function flightPose(d,release) {
  const disc=d.kind==='disc'
  const heading=new Vector3(), previous=new Vector3()
  const basis=new Quaternion(), roll=new Quaternion(), delta=new Quaternion()
  const start=new Quaternion(), final=new Quaternion()
  let initialized=false, loose
  return rotation=>{
    if(!d.thrown) {
      if (!loose) loose={angle:d.spin,pose:rotation.clone()}
      rotation.copy(loose.pose).multiply(roll.setFromAxisAngle(tumble,d.spin-loose.angle))
      return
    }
    if (d.vel.lengthSq()>1e-7) {
      heading.copy(d.vel).normalize()
      if(!initialized) {
        basis.setFromRotationMatrix(new Matrix4().lookAt(origin,heading,normal))
        if(disc) {
          // A shallow bank at eye level, opening into a steeper diagonal
          // on rising throws. Keep the rim tangent to the entire path.
          const bank=.18+.69*heading.y
          basis.multiply(delta.setFromAxisAngle(axle,bank))
          basis.multiply(delta.setFromAxisAngle(new Vector3(1,0,0),-Math.PI/2))
        }
        start.copy(basis)
        initialized=true
      } else {
        // A disc has no nose. When the path reverses its rotation should
        // carry straight through the turn without a half-revolution flip.
        if(disc && previous.dot(heading)<0) heading.negate()
        basis.premultiply(delta.setFromUnitVectors(previous,heading)).normalize()
      }
      previous.copy(heading)
    }
    final.copy(basis)
    if(release && d.age<.084) {
      // Interpolate the base orientation independently from the spin.
      // Slerping directly to a moving target can jump across the pi seam.
      const t=MathUtils.smoothstep(d.age,0,.084)
      delta.copy(start).invert().premultiply(basis)
      final.copy(release.rotation).slerp(start,t).premultiply(delta)
    }
    rotation.copy(final).multiply(roll.setFromAxisAngle(axle,d.spin))
  }
}
