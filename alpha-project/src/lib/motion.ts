/** clamp, lerp, damp and the copy blocks' scroll states. */
import { ENTER_RISE, EXIT_LIFT, type Timing } from '../config'

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export const smoothstep = (t: number) => t * t * (3 - 2 * t)

export const invLerp = (a: number, b: number, v: number) => clamp((v - a) / (b - a || 1))

/** Frame-rate independent version of a "per 60 fps frame" factor, for a frame time in ms. */
export function damp(factor: number, dt: number) {
  return 1 - Math.pow(1 - factor, clamp(dt, 0, 100) / 16.67)
}

/** Opacity, vertical offset (design px) and visibility of a block at a scroll progress. */
export function stateStyle(progress: number, { enter, exit }: Timing) {
  let opacity = 1
  let y = 0
  if (enter && progress < enter[1]) {
    const t = smoothstep(invLerp(enter[0], enter[1], progress))
    opacity = t
    y = lerp(ENTER_RISE, 0, t)
  } else if (exit && progress > exit[0]) {
    const t = smoothstep(invLerp(exit[0], exit[1], progress))
    opacity = 1 - t
    y = lerp(0, EXIT_LIFT, t)
  }
  return { opacity, y, visible: opacity > 0.002 }
}
