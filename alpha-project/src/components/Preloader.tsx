import type { RefObject } from 'react'
import styles from './Preloader.module.css'

export type LoaderPhase = 'loading' | 'burning' | 'ready' | 'done'

type PreloaderProps = {
  phase: LoaderPhase
  /** Host of the burn canvas, created by the app. */
  hostRef: RefObject<HTMLDivElement | null>
  /** Written by the loop every frame, outside React. */
  counterRef: RefObject<HTMLSpanElement | null>
  barRef: RefObject<HTMLDivElement | null>
}

/** Counter, progress line and the host of the burn canvas. */
export function Preloader({ phase, hostRef, counterRef, barRef }: PreloaderProps) {
  return (
    <div className={`${styles.loader} ${phase === 'done' ? styles.gone : ''}`}>
      <div ref={hostRef} className={styles.burn} />
      <div className={`${styles.ui} ${phase !== 'loading' ? styles.leaving : ''}`}>
        <p className={`trim serif ${styles.counter}`} role="status" aria-label="Loading">
          <span ref={counterRef}>0</span>%
        </p>
        <div className={styles.track}>
          <div ref={barRef} className={styles.bar} />
        </div>
      </div>
    </div>
  )
}
