import { useEffect, useRef } from 'react'
import { CURSOR_SMOOTHING } from '../config'
import { damp, lerp } from '../lib/motion'
import styles from './Cursor.module.css'

/**
 * The custom ring cursor (pointer: fine only). It shows once the intro has
 * started and the pointer has moved.
 */
export function Cursor({ introStarted }: { introStarted: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const label = labelRef.current
    if (!root || !label || !window.matchMedia('(pointer: fine)').matches) return

    // starts from the middle of the window
    let x = window.innerWidth / 2
    let y = window.innerHeight / 2
    let targetX = x
    let targetY = y
    let last = performance.now()
    let raf = 0
    let running = false

    const frame = (now: number) => {
      const k = damp(CURSOR_SMOOTHING, Math.max(0, now - last))
      last = now
      x = lerp(x, targetX, k)
      y = lerp(y, targetY, k)
      root.style.transform = `translate3d(${x}px, ${y}px, 0)`
      // at rest: stop until the pointer moves again
      running = Math.abs(targetX - x) > 0.05 || Math.abs(targetY - y) > 0.05
      if (running) raf = requestAnimationFrame(frame)
    }
    const wake = () => {
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      targetX = event.clientX
      targetY = event.clientY
      root.classList.add(styles.visible)
      wake()
    }
    const onLeave = () => {
      // the label keeps its last text while it fades out
      root.classList.remove(styles.visible)
    }
    // one listener for every hover state
    const onOver = (event: PointerEvent) => {
      const hit = event.target instanceof Element ? event.target.closest('a, button, [data-cursor-label]') : null
      root.classList.toggle(styles.hover, hit !== null)
      const labelled = hit?.closest('[data-cursor-label]')
      if (labelled) label.textContent = labelled.getAttribute('data-cursor-label') ?? ''
      root.classList.toggle(styles.labelOn, labelled !== null)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerover', onOver, { passive: true })
    document.documentElement.addEventListener('mouseleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerover', onOver)
      document.documentElement.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  // `data-intro` is set by React; the classes are set with classList, so React never wipes them
  return (
    <div ref={rootRef} className={styles.root} data-intro={introStarted || undefined} aria-hidden="true">
      <span className={styles.ring} />
      <span className={styles.dot} />
      <span ref={labelRef} className={styles.label} />
    </div>
  )
}
