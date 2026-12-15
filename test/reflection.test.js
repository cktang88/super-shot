import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, WebGLCoordinateSystem, WebGPUCoordinateSystem } from 'three/webgpu'
import { reflectCamera } from '../src/reflection.js'

for (const [backend,coordinates] of [['WebGL2',WebGLCoordinateSystem],['WebGPU',WebGPUCoordinateSystem]]) {
  test(backend+' planar image meets the soles and follows camera tilt, height and roll',()=>{
    const eye=new PerspectiveCamera(60,1,.045,180)
    const mirror=new PerspectiveCamera()
    eye.coordinateSystem=coordinates
    for (const [h,yaw,pitch,roll,aspect] of [[1.62,0,0,0,16/9],[.87,-.52,-.29,.075,9/16],
      [5.22,1,-.49,-.28,1.42],[3.75,.24,-1.36,.075,1.6]]) {
      eye.position.set(1,h,4)
      eye.rotation.set(pitch,yaw,roll,'YXZ')
      eye.aspect=aspect
      eye.updateProjectionMatrix()
      eye.updateMatrixWorld()
      const original=eye.matrixWorld.clone()
      reflectCamera(eye,mirror)
      mirror.updateProjectionMatrix()
      assert.ok(eye.matrixWorld.equals(original))
      assert.equal(mirror.coordinateSystem,coordinates)
      assert.ok(Math.abs(mirror.matrixWorld.determinant()-1)<1e-6)
      for (const y of [0,.14,1.82,3.6]) {
        const point=new Vector3(-1,y,-2)
        const mirrored=point.clone().project(mirror)
        const expected=point.clone().setY(-y).project(eye)
        mirrored.y*=-1
        assert.ok(mirrored.distanceTo(expected)<1e-6)
      }
    }
  })
}
