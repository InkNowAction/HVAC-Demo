import { DEPTH_STRENGTH } from '../config'
import type { Frame } from './sequence'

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
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform vec2 uPointer;
uniform vec2 uStrength;
uniform vec2 uCoverScale;
varying vec2 vUv;
void main() {
  vec2 uv = (vUv - 0.5) * uCoverScale + 0.5;
  float depth = texture2D(uDepth, uv).r;
  vec2 displaced = uv + uPointer * uStrength * (depth - 0.5) * 2.0;
  displaced = clamp(displaced, vec2(0.008), vec2(0.992));
  gl_FragColor = texture2D(uColor, displaced);
}
`

const VERTICES = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])
const IMAGE_ASPECT = 1920 / 1080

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

/** WebGL 1: draws one cave frame, cover-fitted, with depth parallax from the pointer. */
export class DepthRenderer {
  readonly canvas: HTMLCanvasElement
  private gl: WebGLRenderingContext | null = null
  private program: WebGLProgram | null = null
  private buffer: WebGLBuffer | null = null
  private textures: WebGLTexture[] = []
  private uploaded: Frame | null = null
  private readonly uniforms: Record<string, WebGLUniformLocation | null> = {}

  constructor(host: HTMLElement) {
    this.canvas = document.createElement('canvas')
    this.canvas.setAttribute('role', 'img')
    this.canvas.setAttribute('aria-label', 'Journey through an ice cave')
    const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true })
    if (!gl) {
      console.warn('WebGL is unavailable: the stage keeps its background')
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

    // unit 0 colour, unit 1 depth
    for (let unit = 0; unit < 2; unit++) {
      const texture = gl.createTexture()
      if (!texture) continue
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      this.textures.push(texture)
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    for (const name of ['uColor', 'uDepth', 'uPointer', 'uStrength', 'uCoverScale']) {
      this.uniforms[name] = gl.getUniformLocation(program, name)
    }
    gl.uniform1i(this.uniforms.uColor ?? null, 0)
    gl.uniform1i(this.uniforms.uDepth ?? null, 1)
    gl.uniform2f(this.uniforms.uStrength ?? null, DEPTH_STRENGTH.x, DEPTH_STRENGTH.y)
  }

  /** Sizes the drawing buffer to the CSS size × min(devicePixelRatio, 2). False while it has no size. */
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

  draw(frame: Frame | null, pointerX: number, pointerY: number) {
    const gl = this.gl
    if (!gl || !this.program || !frame || !this.fit()) return
    if (frame !== this.uploaded) {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, this.textures[0] ?? null)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame.color)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, this.textures[1] ?? null)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame.depth)
      gl.activeTexture(gl.TEXTURE0)
      this.uploaded = frame
    }
    const view = this.canvas.width / this.canvas.height
    const coverX = view > IMAGE_ASPECT ? 1 : view / IMAGE_ASPECT
    const coverY = view > IMAGE_ASPECT ? IMAGE_ASPECT / view : 1
    gl.uniform2f(this.uniforms.uCoverScale ?? null, coverX, coverY)
    gl.uniform2f(this.uniforms.uPointer ?? null, pointerX, pointerY)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  destroy() {
    const gl = this.gl
    if (gl) {
      for (const texture of this.textures) gl.deleteTexture(texture)
      if (this.buffer) gl.deleteBuffer(this.buffer)
      if (this.program) gl.deleteProgram(this.program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    this.textures = []
    this.buffer = null
    this.program = null
    this.gl = null
    this.uploaded = null
    this.canvas.remove()
  }
}
