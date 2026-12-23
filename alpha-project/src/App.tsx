import { useEffect, useRef, useState } from 'react'
import {
  BURN_MS,
  FRAME_COUNT,
  INTRO_AT_MS,
  LOADER_TIMEOUT_MS,
  MIN_LOADER_MS,
  POINTER_SMOOTHING,
  SCROLL_SMOOTHING,
  TIMING,
  type Timing,
} from './config'
import { BurnRenderer } from './lib/burnRenderer'
import { DepthRenderer } from './lib/depthRenderer'
import { drawGlass } from './lib/glassBlur'
import { clamp, damp, invLerp, lerp, stateStyle } from './lib/motion'
import { Sequence, type Frame } from './lib/sequence'
import { CopyState } from './components/CopyState'
import { Cursor } from './components/Cursor'
import { GlassCards } from './components/GlassCards'
import { Header } from './components/Header'
import { Preloader, type LoaderPhase } from './components/Preloader'
import styles from './App.module.css'

const HERO = {
  l1: 'See through complexity.',
  l2: 'Find what matters.',
  text: 'We design intelligent systems that turn complex data, workflows and infrastructure into clear, scalable products.',
}
const MID = {
  l1: 'Complex systems.',
  l2: 'Clear direction.',
  text: 'From fragmented tools to connected infrastructure, Alpha brings every layer into focus.',
}
const FINAL = { l1: 'Built around', l2: 'what matters.', text: 'One connected system. Designed from the core outward.' }

/** The stage, loading, the preloader sequence and the scroll loop. */
export default function App() {
  // "loading" → "burning" → "ready" → "done"
  const [phase, setPhase] = useState<LoaderPhase>('loading')
  const introStarted = phase === 'ready' || phase === 'done'

  const mainRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLDivElement>(null)
  const burnHostRef = useRef<HTMLDivElement>(null)
  const counterRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const cardsRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const midRef = useRef<HTMLElement>(null)
  const finalRef = useRef<HTMLElement>(null)

  // One mount effect drives the whole sequence from its closure: an effect keyed on the phase
  // would cancel the running burn when the phase moves on to "ready".
  useEffect(() => {
    const main = mainRef.current
    const stage = stageRef.current
    const sceneHost = sceneRef.current
    const probe = probeRef.current
    const burnHost = burnHostRef.current
    if (!main || !stage || !sceneHost || !probe || !burnHost) return

    let alive = true
    const timers: number[] = []
    const later = (ms: number, run: () => void) => {
      timers.push(
        window.setTimeout(() => {
          if (alive) run()
        }, ms),
      )
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const renderer = new DepthRenderer(sceneHost)
    const burn = new BurnRenderer(burnHost)
    const sequence = new Sequence()

    // Ready = frame 0 and both fonts are in (or have failed), or 8 s have passed.
    let frameIn = false
    let fontsIn = false
    let timedOut = false
    void sequence.first.then((loaded) => {
      if (!loaded) console.warn('Frame 0 did not load: opening on the empty canvas')
      frameIn = true
    })
    void Promise.all([
      document.fonts.load('400 1em "Instrument Sans"'),
      document.fonts.load('italic 400 1em "Instrument Serif"'),
    ]).then(
      () => {
        fontsIn = true
      },
      () => {
        console.warn('Fonts did not load: using the fallbacks')
        fontsIn = true
      },
    )
    later(LOADER_TIMEOUT_MS, () => {
      timedOut = true
    })

    let step: LoaderPhase = 'loading'
    const go = (next: LoaderPhase) => {
      step = next
      setPhase(next)
    }

    let progress = 0
    let target = 0
    let unit = 1
    let pointerX = 0
    let pointerY = 0
    let pointerTargetX = 0
    let pointerTargetY = 0
    let drawn: Frame | null = null
    let dirty = true
    let burnStart = 0
    let last = performance.now()
    const start = last
    let raf = 0

    /** Places a block for the current progress; `enter` adds the word-by-word reveal. */
    const put = (block: HTMLElement | null, timing: Timing, enter?: readonly [number, number]) => {
      if (!block) return
      const { opacity, y, visible } = stateStyle(progress, timing)
      block.style.opacity = String(opacity)
      block.style.transform = `translate3d(0, ${y * unit}px, 0)`
      block.style.visibility = visible ? 'visible' : 'hidden'
      if (!enter || !visible) return
      const local = invLerp(enter[0], enter[1], progress)
      const words = block.querySelectorAll<HTMLElement>('[data-word]')
      words.forEach((word, at) => {
        word.style.setProperty('--reveal', String(clamp((local - (at / words.length) * 0.58) / 0.34)))
      })
      block.querySelectorAll<HTMLElement>('[data-detail]').forEach((detail) => {
        detail.style.setProperty('--detail', String(clamp((local - 0.62) / 0.38)))
      })
    }
    const apply = () => {
      put(heroRef.current, TIMING.hero)
      put(midRef.current, TIMING.mid, TIMING.mid.enter)
      put(cardsRef.current, TIMING.cards)
      put(finalRef.current, TIMING.final, TIMING.final.enter)
    }

    const measureScroll = () => {
      target = clamp(-main.getBoundingClientRect().top / Math.max(1, main.offsetHeight - window.innerHeight))
    }
    const measure = () => {
      measureScroll()
      unit = probe.getBoundingClientRect().width / 100 || 1
      dirty = true
      // the blue screen is drawn again on resize while loading
      if (step === 'loading') burn.draw(0, performance.now() / 1000)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (reduced) return
      pointerTargetX = (event.clientX / window.innerWidth - 0.5) * 2
      pointerTargetY = (0.5 - event.clientY / window.innerHeight) * 2
    }
    const onPointerLeave = () => {
      pointerTargetX = 0
      pointerTargetY = 0
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.max(0, now - last)
      last = now

      // M1: counter. Linear over at least 1.5 s, waiting at 99 until ready.
      if (step === 'loading') {
        const elapsed = Math.max(0, now - start)
        const ready = (frameIn && fontsIn) || timedOut
        const value = Math.floor(Math.min(elapsed / MIN_LOADER_MS, 1, ready ? 1 : 0.99) * 100)
        if (counterRef.current) counterRef.current.textContent = String(value)
        if (barRef.current) barRef.current.style.transform = `scaleX(${value / 100})`
        if (elapsed >= MIN_LOADER_MS && ready) {
          if (counterRef.current) counterRef.current.textContent = '100'
          if (barRef.current) barRef.current.style.transform = 'scaleX(1)'
          if (reduced) {
            go('ready')
            later(200, () => go('done'))
          } else {
            burnStart = now
            go('burning')
            later(INTRO_AT_MS, () => go('ready'))
            later(BURN_MS, () => go('done'))
          }
        }
      } else if (step === 'burning') {
        // M2: the melt plays its progress 0 → 1 with easeInOutCubic
        const t = Math.min(Math.max(0, now - burnStart) / BURN_MS, 1)
        burn.draw(t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, now / 1000)
      }

      // M4: progress eases toward the scroll position; reduced motion follows it directly
      progress = reduced ? target : lerp(progress, target, damp(SCROLL_SMOOTHING, dt))
      pointerX = lerp(pointerX, pointerTargetX, damp(POINTER_SMOOTHING, dt))
      pointerY = lerp(pointerY, pointerTargetY, damp(POINTER_SMOOTHING, dt))

      // the frame the scroll asks for; the nearest loaded one is drawn
      const nearest = sequence.request(Math.round(progress * (FRAME_COUNT - 1)))
      const moving = pointerX !== pointerTargetX || pointerY !== pointerTargetY
      if (nearest && (nearest !== drawn || dirty || moving)) {
        drawn = nearest
        dirty = false
        renderer.draw(drawn, pointerX, pointerY)
        // in the same frame, the glass copies
        drawGlass(stage, renderer.canvas)
      }

      apply()
    }

    measure()
    window.addEventListener('scroll', measureScroll, { passive: true })
    window.addEventListener('resize', measure)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', onPointerLeave)
    raf = requestAnimationFrame(frame)

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      for (const timer of timers) window.clearTimeout(timer)
      sequence.dispose()
      renderer.destroy()
      burn.destroy()
      window.removeEventListener('scroll', measureScroll)
      window.removeEventListener('resize', measure)
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('mouseleave', onPointerLeave)
    }
  }, [])

  return (
    <>
      <main ref={mainRef} className={styles.main}>
        <div ref={stageRef} className={styles.stage}>
          <div ref={sceneRef} className={styles.scene} />
          <div className={styles.shade} />

          <div className={styles.content}>
            <GlassCards ref={cardsRef} />
            <CopyState
              ref={heroRef}
              first
              headingLevel={1}
              intro={introStarted}
              l1={HERO.l1}
              l2={HERO.l2}
              text={HERO.text}
              button={{ href: '#projects', label: 'Explore Alpha' }}
            />
            <CopyState ref={midRef} headingLevel={2} l1={MID.l1} l2={MID.l2} text={MID.text} />
            <CopyState ref={finalRef} last headingLevel={2} l1={FINAL.l1} l2={FINAL.l2} text={FINAL.text} />
          </div>

          <Header revealed={introStarted} />
          <Preloader phase={phase} hostRef={burnHostRef} counterRef={counterRef} barRef={barRef} />
          {/* Hidden probe: 100 design px wide, to measure the unit */}
          <div ref={probeRef} className={styles.probe} aria-hidden="true" />
        </div>
      </main>
      <Cursor introStarted={introStarted} />
    </>
  )
}
