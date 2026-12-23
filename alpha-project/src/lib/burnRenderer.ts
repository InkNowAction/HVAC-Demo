const VERTEX = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform vec2 uResolution;
uniform float uProgress;
uniform float uTime;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(13.7, 8.4); a *= 0.5; }
  return v;
}
void main() {
  vec2 uv = vUv;
  vec2 p = uv - 0.5;
  p.x *= uResolution.x / uResolution.y;
  float n = fbm(uv * 3.1 + vec2(uTime * 0.035, -uTime * 0.025));
  float detail = fbm(uv * 8.4 - vec2(uTime * 0.02));
  float field = length(p) + (n - 0.5) * 0.24 + (detail - 0.5) * 0.065;
  // 1.02 at 16:10 and narrower, wider screens scaled by their corner distance (0.9434 = 16:10's), + 0.06 so the
  // noisiest corners clear too: at uProgress 1 nothing is left on any screen
  float reach = max(1.02, 1.02 * length(vec2(0.5 * uResolution.x / uResolution.y, 0.5)) / 0.9434) + 0.06;
  float threshold = mix(-0.22, reach, uProgress);
  float edge = 0.045;
  float alpha = smoothstep(threshold - edge, threshold + edge, field);
  float rim = 1.0 - smoothstep(0.006, 0.052, abs(field - threshold));
  float coverage = max(alpha, rim * 0.18);
  vec3 blue = vec3(96.0, 154.0, 202.0) / 255.0;
  vec3 color = mix(blue, vec3(1.0), rim * 0.68);
  gl_FragColor = vec4(color * coverage, coverage);
}
`

const VERTICES = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])

function buildProgram(gl: WebGLRenderingContext, vertexSource: string, fragmentSource: string) {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('Shader did not compile:', gl.getShaderInfoLog(shader))
      gl.deleteShader(shader)
      return null
    }
    return shader
  }
  const vertex = compile(gl.VERTEX_SHADER, vertexSource)
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
  const program = vertex && fragment ? gl.createProgram() : null
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex)
    if (fragment) gl.deleteShader(fragment)
    return null
  }
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Shader did not link:', gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return null
  }
  return program
}

/** WebGL 1: the preloader's frost-blue screen, and the melt that reveals the page. */
export class BurnRenderer {
  readonly canvas: HTMLCanvasElement
  private gl: WebGLRenderingContext | null = null
  private program: WebGLProgram | null = null
  private buffer: WebGLBuffer | null = null
  private readonly uniforms: Record<string, WebGLUniformLocation | null> = {}

  constructor(host: HTMLElement) {
    this.canvas = document.createElement('canvas')
    const gl = this.canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true })
    if (!gl) {
      console.warn('WebGL is unavailable: the preloader hides without the melt')
      return
    }
    host.append(this.canvas)
    this.gl = gl
    this.program = buildProgram(gl, VERTEX, FRAGMENT)
    if (!this.program) return
    const program = this.program

    this.buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, VERTICES, gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'aPosition')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    gl.useProgram(program)
    for (const name of ['uResolution', 'uProgress', 'uTime']) {
      this.uniforms[name] = gl.getUniformLocation(program, name)
    }
    // the blue screen, drawn once at progress 0
    this.draw(0, performance.now() / 1000)
  }

  /** `progress` 0 → 1 melts the blue away from the centre; `time` in seconds. */
  draw(progress: number, time: number) {
    const gl = this.gl
    if (!gl || !this.program || !this.fit()) return
    gl.uniform2f(this.uniforms.uResolution ?? null, this.canvas.width, this.canvas.height)
    gl.uniform1f(this.uniforms.uProgress ?? null, progress)
    gl.uniform1f(this.uniforms.uTime ?? null, time)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  resize() {
    this.fit()
  }

  /** Drawing buffer = CSS size × min(devicePixelRatio, 2). False while it has no size. */
  private fit() {
    const rect = this.canvas.getBoundingClientRect()
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.round(rect.width * ratio)
    const height = Math.round(rect.height * ratio)
    if (width < 1 || height < 1) return false
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width
      this.canvas.height = height
    }
    this.gl?.viewport(0, 0, width, height)
    return true
  }

  destroy() {
    const gl = this.gl
    if (gl) {
      if (this.buffer) gl.deleteBuffer(this.buffer)
      if (this.program) gl.deleteProgram(this.program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    this.buffer = null
    this.program = null
    this.gl = null
    this.canvas.remove()
  }
}
