import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

type Blob = {
  position: THREE.Vector2
  velocity: THREE.Vector2
  radius: number
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function createBlobs(count: number): Blob[] {
  return Array.from({ length: count }, () => ({
    position: new THREE.Vector2(Math.random() * 0.76 + 0.12, Math.random() * 0.42 + 0.29),
    velocity: new THREE.Vector2((Math.random() - 0.5) * 0.075, (Math.random() - 0.5) * 0.032),
    radius: Math.random() * 0.075 + 0.085,
  }))
}

function LiquidShaderPlane() {
  const materialRef = useRef<THREE.ShaderMaterial>(null)
  const hostRef = useRef<HTMLElement | null>(null)
  const { size } = useThree()

  const blobData = useRef<Blob[]>(createBlobs(5))
  const pointer = useRef(new THREE.Vector2(0.5, 0.5))
  const targetHover = useRef(0)
  const hover = useRef(0)

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(size.width, size.height) },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uHover: { value: 0 },
      uBlobCount: { value: 5 },
      uBlobPositions: { value: Array.from({ length: 8 }, () => new THREE.Vector2(0, 0)) },
      uBlobRadii: { value: new Array(8).fill(0.1) },
      uDistortion: { value: 0.048 },
      uNoiseScale: { value: 5.5 },
    }),
    [size.height, size.width],
  )

  useEffect(() => {
    uniforms.uResolution.value.set(size.width, size.height)
  }, [size, uniforms])

  useEffect(() => {
    hostRef.current = document.querySelector('[data-liquid-glass-nav="true"]') as HTMLElement | null

    const handleMove = (event: PointerEvent) => {
      if (!hostRef.current) return
      const rect = hostRef.current.getBoundingClientRect()
      const x = (event.clientX - rect.left) / rect.width
      const y = 1 - (event.clientY - rect.top) / rect.height
      pointer.current.set(clamp(x, 0, 1), clamp(y, 0, 1))
    }

    const handleEnter = () => {
      targetHover.current = 1
    }

    const handleLeave = () => {
      targetHover.current = 0
    }

    window.addEventListener('pointermove', handleMove)
    hostRef.current?.addEventListener('pointerenter', handleEnter)
    hostRef.current?.addEventListener('pointerleave', handleLeave)

    return () => {
      window.removeEventListener('pointermove', handleMove)
      hostRef.current?.removeEventListener('pointerenter', handleEnter)
      hostRef.current?.removeEventListener('pointerleave', handleLeave)
    }
  }, [])

  useFrame((state, delta) => {
    if (!materialRef.current) return

    uniforms.uTime.value = state.clock.elapsedTime
    hover.current = lerp(hover.current, targetHover.current, 0.06)
    uniforms.uHover.value = hover.current
    uniforms.uPointer.value.lerp(pointer.current, 0.08)

    const blobs = blobData.current
    for (let index = 0; index < blobs.length; index += 1) {
      const blob = blobs[index]

      blob.position.x += blob.velocity.x * delta
      blob.position.y += blob.velocity.y * delta

      blob.velocity.x += (pointer.current.x - blob.position.x) * 0.0012 * hover.current
      blob.velocity.y += (pointer.current.y - blob.position.y) * 0.0012 * hover.current

      blob.velocity.multiplyScalar(0.994)

      if (blob.position.x < 0.08 || blob.position.x > 0.92) blob.velocity.x *= -1
      if (blob.position.y < 0.22 || blob.position.y > 0.78) blob.velocity.y *= -1

      blob.position.x = clamp(blob.position.x, 0.08, 0.92)
      blob.position.y = clamp(blob.position.y, 0.22, 0.78)

      uniforms.uBlobPositions.value[index].copy(blob.position)
      uniforms.uBlobRadii.value[index] = blob.radius * (1 + hover.current * 0.08)
    }

    materialRef.current.uniformsNeedUpdate = true
  })

  const vertexShader = `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `

  const fragmentShader = `
    precision highp float;

    varying vec2 vUv;

    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec2 uPointer;
    uniform float uHover;
    uniform int uBlobCount;
    uniform vec2 uBlobPositions[8];
    uniform float uBlobRadii[8];
    uniform float uDistortion;
    uniform float uNoiseScale;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      vec2 u = f * f * (3.0 - 2.0 * f);

      return mix(a, b, u.x) +
             (c - a) * u.y * (1.0 - u.x) +
             (d - b) * u.x * u.y;
    }

    float fbm(vec2 p) {
      float value = 0.0;
      float amplitude = 0.5;
      for (int i = 0; i < 5; i++) {
        value += amplitude * noise(p);
        p *= 2.0;
        amplitude *= 0.5;
      }
      return value;
    }

    float metaballField(vec2 uv) {
      float field = 0.0;
      for (int i = 0; i < 8; i++) {
        if (i >= uBlobCount) break;
        vec2 delta = uv - uBlobPositions[i];
        float radius = uBlobRadii[i];
        field += (radius * radius) / (dot(delta, delta) + 0.0008);
      }
      return field;
    }

    void main() {
      vec2 uv = vUv;
      vec2 flowUv = uv + vec2(uTime * 0.03, -uTime * 0.015);

      float n1 = fbm(flowUv * uNoiseScale + vec2(0.0, uTime * 0.08));
      float n2 = fbm(flowUv * (uNoiseScale * 1.35) - vec2(uTime * 0.05, 0.0));
      vec2 noiseVec = vec2(n1 - 0.5, n2 - 0.5);

      float field = metaballField(uv + noiseVec * 0.03);
      float liquidMask = smoothstep(1.55, 2.25, field);
      float innerGlow = smoothstep(1.1, 2.5, field);
      float edge = smoothstep(1.5, 1.9, field) - smoothstep(1.9, 2.35, field);

      vec2 pointerDelta = uv - uPointer;
      float pointerInfluence = exp(-dot(pointerDelta, pointerDelta) * 18.0);

      vec2 distort = noiseVec * uDistortion * (0.45 + 0.55 * innerGlow + 0.35 * uHover);
      distort += normalize(pointerDelta + 0.0001) * pointerInfluence * 0.01 * uHover;

      float refractBand = fbm((uv + distort) * 8.0 + uTime * 0.08);
      float softStreaks = smoothstep(0.45, 0.9, refractBand) * 0.18;

      vec3 baseGlass = vec3(0.94, 0.94, 0.95);
      vec3 liquidCore = vec3(0.08, 0.08, 0.09);
      vec3 haze = vec3(0.77 + n1 * 0.08);
      vec3 color = baseGlass;

      color = mix(color, haze, 0.16);
      color = mix(color, liquidCore, liquidMask * 0.78);
      color += vec3(1.0) * edge * 0.33;
      color += vec3(softStreaks) * liquidMask;

      float topLight = smoothstep(1.0, 0.15, uv.y) * 0.14;
      float bottomShade = smoothstep(0.0, 0.6, uv.y) * 0.08;
      color += topLight;
      color -= bottomShade;

      float pointerSpec = pow(pointerInfluence, 2.0) * 0.18 * uHover;
      color += vec3(pointerSpec);

      float vignette = smoothstep(1.15, 0.25, distance(uv, vec2(0.5)));
      color *= 0.95 + vignette * 0.08;

      float gray = dot(color, vec3(0.299, 0.587, 0.114));
      color = vec3(gray);

      float alpha = 0.58 + liquidMask * 0.18 + edge * 0.12;
      alpha = clamp(alpha, 0.0, 0.9);

      gl_FragColor = vec4(color, alpha);
    }
  `

  return (
    <mesh>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
      />
    </mesh>
  )
}

export function LiquidGlassNavbar() {
  return (
    <header className="liquid-glass-navbar" data-liquid-glass-nav="true">
      <div className="shader-layer" aria-hidden="true">
        <Canvas
          orthographic
          camera={{ position: [0, 0, 1], zoom: 1 }}
          dpr={[1, 2]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <LiquidShaderPlane />
        </Canvas>
      </div>

      <div className="content-layer">
        <div className="brand-mark">S+V</div>

        <div className="controls-group">
          <button type="button" className="icon-pill" aria-label="Open menu">
            ✦
          </button>
          <button type="button" className="nav-pill muted-pill">
            Expertise
          </button>
          <button type="button" className="nav-pill nav-pill-dark">
            Start a project
          </button>
        </div>
      </div>
    </header>
  )
}
