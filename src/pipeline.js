import {
  Color, HalfFloatType, RenderPipeline, UnsignedByteType, Vector2, Vector3,
} from 'three/webgpu'
import {
  Break, Fn, If, Loop, abs, cos, dot, float, getScreenPosition, getViewPosition,
  interleavedGradientNoise, ivec2, max, min, mix, normalize, pass, reflect,
  renderOutput, rtt, screenCoordinate, sin, smoothstep, textureSize, uniform,
  uv, vec2, vec3, vec4,
} from 'three/tsl'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { applyGtvbaoPreset, gtvbao, gtvbaoDenoise, renderPassAfter } from 'three-gtvbao'
import { getDepthNormal } from 'three-gtvbao/src/GTVBAODepthNormal.js'

// A single TSL graph builds GLSL for WebGL2 or WGSL for WebGPU. Work in linear
// HDR until the final output transform, including the foreground hand pass.

function floorReflection(p, scene, depth, camera, high) {
  const { up, projection, pixel, planes } = camera
  const incident = normalize(p).toVar()
  const ray = reflect(incident, up).toVar()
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
      const grazing = dot(incident, up).add(1)
      const fresnel = grazing.mul(grazing).mul(grazing).mul(.32).add(.095)

      // A widening four-tap cone softens distant reflections on brushed metal.
      const radius = pixel.mul(b.mul(.14).add(.55))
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
        const weight = max(cosine.sub(.06), 0).mul(max(d2.oneMinus(), 0)).toVar()
        shade.addAssign(weight)
        bounce.addAssign(min(scene.sample(coord).level(0).rgb, 2).mul(weight))
        dir.assign(dir.mul(-.73737).add(dir.yx.mul(vec2(-.67549, .67549))))
      })
      const pigment = scene.sample(center).level(0).rgb
      const falloff = smoothstep(16, 32, p.z.negate()).oneMinus().div(count)
      result.rgb.assign(bounce.mul(pigment.mul(.75).add(.22)).mul(falloff))
      // Medium uses the diffuse sample weights for a cheaper contact shadow.
      if (!high) result.a.assign(min(shade.mul(2.1).mul(falloff), .53))
      const deck = abs(dot(p, up).add(height)).lessThan(.025).and(dot(n, up).greaterThan(.94))
      If(deck, () => {
        const spec = floorReflection(p, scene, depth, camera, high)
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

// A compact highlight pyramid with a soft knee. The short and wide halos
// have independent weights, so the glowing clock face retains its markings.
function glow(source, extract = false) {
  return Fn(() => {
    const offset = vec2(extract ? 1 : 1.66).div(vec2(textureSize(source, 0)))
    const tap = sign => {
      const c = source.sample(uv().add(offset.mul(sign))).rgb
      if (!extract) return c
      const peak = max(max(c.r, c.g), c.b)
      return min(c, 4).mul(smoothstep(.55, 1.18, peak))
    }
    const sum = tap(vec2(1)).add(tap(vec2(-1))).add(tap(vec2(-1, 1))).add(tap(vec2(1, -1)))
    return vec4(extract ? sum.mul(.25) : sum.mul(.125).add(source.rgb.mul(.5)), 1)
  })()
}

// Short screen-space integration towards the painted sun. Only gaps in
// the skyline contribute, so the towers and cables break up the shafts.
function shafts(depth, sun, frustum) {
  return Fn(() => {
    const ray = sun.xy.sub(uv())
    const radius = ray.mul(frustum).length()
    const power = sun.z.mul(smoothstep(.03, .63, radius).oneMinus())
    const sum = float(0).toVar()
    If(power.greaterThan(.002), () => {
      const dimensions = vec2(textureSize(depth, 0))
      const jitter = interleavedGradientNoise(screenCoordinate)
      Loop(24, ({ i }) => {
        const f = float(i).add(jitter).div(24)
        const coord = uv().add(ray.mul(f))
        const z = depth.load(ivec2(coord.mul(dimensions))).r
        sum.addAssign(smoothstep(.99997, 1, z).mul(f.oneMinus()))
      })
    })
    return vec4(vec3(1, .74, .44).mul(sum).mul(power).mul(.015), 1)
  })()
}

function grade(color) {
  // Cool ink in deep shadows and a soft shoulder on gold and energy effects.
  const r = uv().mul(2).sub(1)
  const base = color.mul(float(1.045).sub(dot(r, r).mul(.115)))
  const luma = dot(base, vec3(.2126, .7152, .0722))
  const shadow = vec3(-.0045, -.001, .0035).mul(smoothstep(.02, .31, luma).oneMinus())
  const tint = mix(vec3(luma), base, 1.055).add(shadow).toVar()
  const bright = max(tint.sub(.81), 0)
  const grain = interleavedGradientNoise(screenCoordinate).sub(.5).mul(.005)
  return max(min(tint, .81).add(bright.div(bright.mul(4).add(1))).add(grain), 0)
}

// Work in display space, after compositing hands with the world. A flat
// central field protects the reticle, the release point and nearby tracers.
// Sample all three channels at the same position until the outer field.
function lens(display, high, data) {
  const p = uv().mul(2).sub(1)
  const field = smoothstep(.47,2,dot(p,p)).mul(data.optics)
  const coord = uv().sub(p.mul(field).mul(.011))
  const base = high ? fxaa(display.sample(coord)) : display.sample(coord)
  return Fn(() => {
    const rgb = base.rgb.toVar()
    const fringe = p.mul(data.pixel).mul(field).mul(1.38)
    const red = display.sample(coord.sub(fringe)).r
    const blue = display.sample(coord.add(fringe)).b
    const shifted = vec3(red,rgb.g,blue)
    // Subtle print texture in midtones, stable from one frame to the next.
    const grain = interleavedGradientNoise(screenCoordinate).sub(.5)
    const response = dot(rgb,vec3(.2126,.7152,.0722)).clamp(0,1)
    const density = response.mul(response.oneMinus()).mul(.061).mul(data.optics)
    return vec4(mix(rgb,shifted,field.mul(.7)).add(grain.mul(density)),1)
  })()
}

export class Pipeline {
  constructor(renderer) {
    this.renderer = renderer
    this.supported = !renderer.backend.isWebGLBackend || renderer.backend.extensions.has('EXT_color_buffer_float')
    this.resources = []
    this.clear = new Color()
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
    const world = keep(pass(scene, camera, { samples: 0 }))
    const color = world.getTextureNode()
    const depth = world.getTextureNode('depth')
    const data = this.data = {
      inverse: uniform(camera.projectionMatrixInverse),
      projection: uniform(camera.projectionMatrix),
      pixel: uniform(new Vector2()),
      planes: uniform(new Vector2()),
      frustum: uniform(new Vector2()),
      up: uniform(new Vector3()),
      height: uniform(0),
      optics: uniform(1),
      sun: uniform(new Vector3()),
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
      let atmosphere = vec3(0)
      if (high) {
        const ao = keep(gtvbao(depth, normals, camera))
        const denoise = keep(gtvbaoDenoise(ao.getTextureNode(), depth, normals, camera, { linearDepthSource: ao }))
        applyGtvbaoPreset(ao, 'No Temporal Low', denoise)
        renderPassAfter(normals, world)
        renderPassAfter(ao, normals)
        this.ao = ao
        const coverage = ao.createDepthAwareAoFromBuffers(denoise.getTextureNode(), depth, normals, uv())
        visibility = mix(.33, 1, coverage)
        atmosphere = target(shafts(depth, data.sun, data.frustum), .25, 'SunShafts').rgb
      }
      const bright = target(glow(color, true), .25, 'Highlights')
      const halo = target(glow(bright), .125, 'NearBloom')
      const haze = target(glow(halo), .0625, 'WideBloom')
      surface = Fn(() => {
        const light = interpolate(indirect, depth, data.planes).toVar()
        const shaded = color.rgb.mul(light.a.oneMinus()).add(light.rgb).mul(visibility)
        return grade(shaded.add(halo.rgb.mul(.16)).add(haze.rgb.mul(.18)).add(atmosphere))
      })()
    }

    if (handsScene && handsCamera) {
      const front = keep(pass(handsScene, handsCamera, { samples: 0 }))
      const hands = front.getTextureNode()
      // Use the opaque geometry's depth for coverage. The additive flash
      // writes light without depth and must never occlude the scene behind it.
      const uncovered = front.getTextureNode('depth').r.greaterThanEqual(1)
      surface = uncovered.select(surface, vec3(0)).add(hands.rgb)
    }
    const pipeline = this.pipeline = keep(new RenderPipeline(renderer))
    const output = vec4(surface, 1)
    if (effects) {
      pipeline.outputColorTransform = false
      const display = target(renderOutput(output, renderer.toneMapping, renderer.outputColorSpace), 1, 'Display', UnsignedByteType)
      pipeline.outputNode = lens(display,high,data)
    } else {
      pipeline.outputNode = output
    }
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
    const projection = camera.projectionMatrix.elements
    camera.updateMatrixWorld()
    data.frustum.value.set(1 / projection[0], 1 / projection[5])
    data.planes.value.set(1 / camera.near, 1 / camera.far)
    data.height.value = camera.matrixWorld.elements[13]
    data.up.value.setFromMatrixColumn(camera.matrixWorldInverse, 1)
    const sun = data.sun.value.set(0, 0, 0)
    const sky = quality === 'high' && scene.children.find(child => child.userData.sunPosition)
    if (sky) {
      sun.copy(sky.userData.sunPosition).applyMatrix4(camera.matrixWorldInverse)
      if (sun.z < -1) {
        sun.applyMatrix4(camera.projectionMatrix)
        const fade = (1 - Math.max(Math.abs(sun.x), Math.abs(sun.y))) * 6
        sun.set(.5 + .5 * sun.x, .5 - .5 * sun.y, Math.min(1, Math.max(0, fade)))
      } else sun.z = 0
    }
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
  }
}
