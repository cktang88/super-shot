import { daylight } from './sunlight.js'
import { glare } from './highlights.js'
import { atmosphere } from './atmosphere.js'
import {
  Color, HalfFloatType, RenderPipeline, UnsignedByteType, Vector2, Vector3,
} from 'three/webgpu'
import {
  Break, Fn, If, Loop, abs, cos, dot, float, getScreenPosition, getViewPosition,
  interleavedGradientNoise, ivec2, max, min, mix, normalize, pass, reflect,
  renderOutput, rtt, screenCoordinate, sin, smoothstep, textureSize, uniform,
  uv, vec2, vec3, vec4,
} from 'three/tsl'
import { print, logDistance } from './print.js'
import { floorMirror, reflectCamera } from './reflection.js'
import { applyGtvbaoPreset, gtvbao, gtvbaoDenoise, renderPassAfter } from 'three-gtvbao'
import { getDepthNormal } from 'three-gtvbao/src/GTVBAODepthNormal.js'

// A single TSL graph builds GLSL for WebGL2 or WGSL for WebGPU. Work in linear
// HDR until the final output transform, including the foreground hand pass.

function screenReflection(p, normal, polish, scene, depth, camera, high) {
  const { projection, pixel, planes } = camera
  const incident = normalize(p).toVar()
  const ray = reflect(incident, normal).toVar()
  const previous = float(.02).toVar()
  const result = vec4(0).toVar()
  const steps = high ? 22 : 11
  const dimensions = vec2(textureSize(depth, 0))
  const distance = coord => {
    const d = depth.load(ivec2(coord.mul(dimensions))).r
    return mix(planes.x, planes.y, d).reciprocal()
  }

  // March the mirror ray against the depth buffer. Grow the interval with
  // distance and refine each credible crossing to stabilize moving reflections.
  Loop(steps, ({ i }) => {
    const f = float(i).add(1).div(steps)
    const t = f.mul(f.mul(27).add(2)).add(.045).toVar()
    const test = p.add(ray.mul(t)).toVar()
    const coord = getScreenPosition(test, projection).toVar()
    const edge = abs(coord.sub(.5))
    If(test.z.greaterThan(-.1).or(max(edge.x, edge.y).greaterThan(.5)), () => { Break() })

    const delta = test.z.negate().sub(distance(coord)).toVar()
    // A near object between the camera and floor is not a hit.
    If(delta.greaterThanEqual(0).and(delta.lessThan(t.sub(previous).add(.35))), () => {
      const a = float(previous).toVar(), b = float(t).toVar()
      Loop(high ? 4 : 2, () => {
        const mid = a.add(b).mul(.5).toVar()
        const q = p.add(ray.mul(mid)).toVar()
        const crossed = q.z.negate().greaterThanEqual(distance(getScreenPosition(q, projection)))
        If(crossed, () => { b.assign(mid) }).Else(() => { a.assign(mid) })
      })
      const hit = p.add(ray.mul(b)).toVar()
      const at = getScreenPosition(hit, projection).toVar()
      const mismatch = hit.z.negate().sub(distance(at))
      const border = min(at, at.oneMinus())
      const confidence = smoothstep(.07, .33, mismatch).oneMinus()
        .mul(smoothstep(0, .055, min(border.x, border.y)))
        .mul(smoothstep(13, 29, b).oneMinus())
      const grazing = dot(incident, normal).add(1).saturate()
      const fresnel = grazing.pow(3).mul(.32).add(.095).add(polish.mul(.32))

      // A widening four-tap cone softens distant reflections on brushed metal.
      const radius = pixel.mul(b.mul(.14).add(.55)).mul(polish.mul(-.64).add(1.24))
      const sample = sign => scene.sample(at.add(radius.mul(sign))).level(0).rgb
      const light = sample(vec2(1)).add(sample(vec2(-1)))
        .add(sample(vec2(1, -1))).add(sample(vec2(-1, 1))).mul(.25)
      result.assign(vec4(min(light, 2), fresnel.mul(confidence)))
      Break()
    })
    previous.assign(t)
  })
  return result
}

function indirectLight(scene, depth, normals, camera, high) {
  return Fn(() => {
    const { inverse, pixel, frustum, up, height } = camera
    const center = uv().div(pixel).add(.01).floor().add(.5).mul(pixel).toVar()
    const position = coord => getViewPosition(coord, depth.sample(coord).level(0).r, inverse)
    const p = position(center).toVar()
    const n = normalize(normals.sample(uv()).rgb).toVar()
    const result = vec4(0).toVar()

    If(p.z.greaterThan(-32), () => {
      // One-bounce diffuse colour from nearby surfaces. The world-space
      // radius stays fixed as the player moves or changes the field of view.
      const angle = interleavedGradientNoise(screenCoordinate).mul(Math.PI * 2)
      const dir = vec2(cos(angle), sin(angle)).toVar()
      const radius = vec2(.5).div(frustum.mul(max(p.z.negate(), 1.45)))
      const bounce = vec3(0).toVar()
      const shade = float(0).toVar()
      const count = high ? 10 : 7
      Loop(count, ({ i }) => {
        const f = float(i).add(.5).div(count)
        const coord = center.add(radius.mul(dir).mul(f.mul(f).mul(.88).add(.038))).toVar()
        const delta = position(coord).sub(p).toVar()
        const d2 = dot(delta, delta)
        const cosine = dot(n, delta).sub(.012).div(d2.add(.0001).sqrt())
        // Two facing patches transfer diffuse energy. Reject open edges
        // and backfaces to keep silhouettes out of the colour bleed.
        const emitter = normals.sample(coord).level(0).rgb
        const facing = dot(emitter,delta).negate().div(d2.add(.0001).sqrt()).saturate()
        const edge = min(coord,coord.oneMinus())
        const weight = max(cosine.sub(.035), 0).mul(max(d2.oneMinus(), 0))
          .mul(smoothstep(0,.026,min(edge.x,edge.y))).toVar()
        shade.addAssign(weight)
        bounce.addAssign(min(scene.sample(coord).level(0).rgb, 4).mul(weight).mul(facing))
        dir.assign(dir.mul(-.73737).add(dir.yx.mul(vec2(-.67549, .67549))))
      })
      const sample = scene.sample(center).level(0).toVar()
      const pigment = sample.rgb
      const falloff = smoothstep(16, 32, p.z.negate()).oneMinus().div(count)
      result.rgb.assign(bounce.mul(pigment.mul(.91).add(.13)).mul(falloff).mul(2.32))
      // Medium uses the diffuse sample weights for a cheaper contact shadow.
      if (!high) result.a.assign(min(shade.mul(2.1).mul(falloff), .53))
      const deck = abs(dot(p, up).add(height).sub(3.6)).lessThan(.025).and(dot(n, up).greaterThan(.94))
      // Architectural metal stores its polish above the opaque alpha
      // range in the HDR pass. Reject edge pixels whose normal faces away.
      const polish=sample.a.sub(1).saturate()
      const metal=polish.greaterThan(.12).and(dot(n,p).lessThan(-.05))
      If(deck.or(metal), () => {
        const spec = screenReflection(p, deck.select(up,n), polish, scene, depth, camera, high)
        const weight = spec.a.mul(smoothstep(.015, .095, max(pigment.r, pigment.g)))
        result.rgb.addAssign(spec.rgb.mul(weight))
        result.a.addAssign(weight)
      })
    })
    return result
  })()
}

// Edge-aware interpolation keeps a bright reflection from spilling onto
// a foreground figure. The base art and silhouette stay at native resolution.
function interpolate(light, depth, planes) {
  const distance = at => mix(planes.x, planes.y, depth.sample(at).r).reciprocal()
  const z = distance(uv()).toVar()
  const size = vec2(textureSize(light, 0))
  const grid = uv().mul(size).sub(.5)
  const a = grid.fract().mul(.76).add(.12)
  const sum = float(.01).toVar(), weighted = vec4(0).toVar()
  for (let x = 0; x <= 1; x++) {
    for (let y = 0; y <= 1; y++) {
      const coord = grid.floor().add(vec2(x + .5, y + .5)).div(size)
      const diff = abs(distance(coord).sub(z))
      const edge = smoothstep(.018, z.mul(.055).add(.035), diff).oneMinus()
      const w = (x ? a.x : a.x.oneMinus()).mul(y ? a.y : a.y.oneMinus()).mul(edge).toVar()
      sum.addAssign(w)
      weighted.addAssign(light.sample(coord).mul(w))
    }
  }
  return weighted.div(sum)
}

export class Pipeline {
  constructor(renderer) {
    this.renderer = renderer
    this.supported = !renderer.backend.isWebGLBackend || renderer.backend.extensions.has('EXT_color_buffer_float')
    this.resources = []
    this.clear = new Color()
    this.weather = new Vector3()
  }

  build(scene, camera, quality, handsScene, handsCamera) {
    this.dispose()
    this.scene = scene
    this.camera = camera
    this.quality = quality
    this.handsScene = handsScene
    this.handsCamera = handsCamera
    const renderer = this.renderer
    const high = quality === 'high'
    const effects = quality !== 'low'
    const keep = node => {
      this.resources.push(node)
      return node
    }
    const target = (node, scale, name, type = HalfFloatType) => {
      const image = keep(rtt(node, null, null, { resolutionScale: scale, depthBuffer: false, type }))
      image.name = name
      return image
    }

    // Keep scene depth sampleable on both backends, then antialias the
    // composite. This also avoids two full-size multisample colour buffers.
    const format = { samples: 0, type: this.supported ? HalfFloatType : UnsignedByteType }
    const world = keep(pass(scene, camera,format))
    const color = world.getTextureNode()
    const depth = world.getTextureNode('depth')
    const data = this.data = {
      inverse: uniform(camera.projectionMatrixInverse),
      world: uniform(camera.matrixWorld),
      weather: uniform(this.weather),
      projection: uniform(camera.projectionMatrix),
      pixel: uniform(new Vector2()),
      planes: uniform(new Vector2()),
      frustum: uniform(new Vector2()),
      up: uniform(new Vector3()),
      height: uniform(0),
      optics: uniform(1),
    }

    let surface = color.rgb
    if (effects) {
      // Derive view normals once for all materials, even unlit painted meshes.
      const scale = high ? .5 : 1 / 3
      const center = uv().div(data.pixel).add(.01).floor().add(.5).mul(data.pixel)
      const normal = getDepthNormal(center, depth, data.inverse, false, d => d)
      const normals = target(vec4(normal, 1), scale, 'SurfaceNormals')
      const indirect = target(indirectLight(color, depth, normals, data, high), scale, 'ReflectedLight')
      let visibility = float(1)

      if (high) {
        const ao = keep(gtvbao(depth, normals, camera))
        const denoise = keep(gtvbaoDenoise(ao.getTextureNode(), depth, normals, camera, { linearDepthSource: ao }))
        applyGtvbaoPreset(ao, 'No Temporal Low', denoise)
        renderPassAfter(normals, world)
        renderPassAfter(ao, normals)
        this.ao = ao
        const coverage = ao.createDepthAwareAoFromBuffers(denoise.getTextureNode(), depth, normals, uv())
        visibility = mix(.33, 1, coverage)
      }
      surface = Fn(() => {
        const light = interpolate(indirect, depth, data.planes).toVar()
        const shaded = color.rgb.mul(light.a.oneMinus()).add(light.rgb).mul(visibility)
        return shaded
      })()
    }

    // Use scene energy, before the separately projected hands. A halo
    // behind the player cannot bleed over the foreground silhouette.
    if (effects) {
      const halo=glare(color,data.pixel,target,high)
      // Retain a little halation on dark strokes without washing silver
      // over a red suit as it crosses a bright strip in the floor.
      const paper=mix(.23,1,smoothstep(.015,.18,max(color.g,color.b)))
      surface=surface.add(halo.mul(data.optics).mul(paper))
      if (handsScene) surface=surface.add(daylight(color,depth,data,target,high))
    }
    let distance=logDistance(depth.r,camera.near,camera.far)
    if (handsScene && handsCamera) {
      this.mirror=floorMirror(scene,quality,keep,format)
      surface=atmosphere(this.mirror.combine(surface,depth,data),depth,data)
      const front = keep(pass(handsScene, handsCamera,format))
      const hands = front.getTextureNode()
      // Use the opaque geometry's depth for coverage. The additive flash
      // writes light without depth and must never occlude the scene behind it.
      const frontDepth=front.getTextureNode('depth').r
      const uncovered=frontDepth.greaterThanEqual(1)
      distance=uncovered.select(distance,logDistance(frontDepth,handsCamera.near,handsCamera.far))
      surface = uncovered.select(surface, vec3(0)).add(hands.rgb)
    }
    const pipeline = this.pipeline = keep(new RenderPipeline(renderer))
    const output=renderOutput(vec4(surface,1),renderer.toneMapping,renderer.outputColorSpace)
    pipeline.outputColorTransform=false
    const display=target(vec4(output.rgb,distance),1,'Plates',UnsignedByteType)
    pipeline.outputNode=print(display,high,data,effects)
  }

  render(scene, camera, quality = 'high', handsScene, handsCamera, optics=true) {
    if (!this.supported) quality = 'low'
    if (this.scene !== scene || this.camera !== camera || this.quality !== quality ||
        this.handsScene !== handsScene || this.handsCamera !== handsCamera) {
      this.build(scene, camera, quality, handsScene, handsCamera)
    }

    const renderer = this.renderer
    const data = this.data
    data.optics.value = Number(optics)
    if (camera.coordinateSystem !== renderer.coordinateSystem) {
      camera.coordinateSystem = renderer.coordinateSystem
      camera.updateProjectionMatrix()
    }
    const projection = camera.projectionMatrix.elements
    camera.updateMatrixWorld()
    data.frustum.value.set(1 / projection[0], 1 / projection[5])
    data.planes.value.set(1 / camera.near, 1 / camera.far)
    data.height.value = camera.matrixWorld.elements[13]
    data.up.value.setFromMatrixColumn(camera.matrixWorldInverse, 1)
    if (this.mirror) reflectCamera(camera,this.mirror.camera,this.mirror.overscan)
    renderer.getDrawingBufferSize(data.pixel.value)
    // Prime the AO resolution before the denoiser reads it on the very
    // first frame. The denoiser's texture dependency then schedules the AO.
    this.ao?.setSize(data.pixel.value.x, data.pixel.value.y)
    data.pixel.value.set(1 / data.pixel.value.x, 1 / data.pixel.value.y)

    const alpha = renderer.getClearAlpha()
    const auto = renderer.autoClear
    renderer.getClearColor(this.clear)
    renderer.setRenderTarget(null)
    renderer.setClearColor(0, 0)
    renderer.autoClear = true
    try {
      this.pipeline.render()
    } finally {
      renderer.setRenderTarget(null)
      renderer.setClearColor(this.clear, alpha)
      renderer.autoClear = auto
    }
  }

  dispose() {
    for (const resource of this.resources) resource.dispose()
    this.resources.length = 0
    this.scene = null
    this.ao = null
    this.mirror = null
  }
}
