import { Fragment, type CSSProperties, type ReactNode, type Ref } from 'react'
import styles from './CopyState.module.css'

type CopyStateProps = {
  l1: string
  l2: string
  text: string
  /** `h1` in the hero, `h2` in the others. */
  headingLevel: 1 | 2
  /** The hero: on screen from the start. */
  first?: boolean
  /** The last block sits lower on phones. */
  last?: boolean
  /** True once the intro starts: plays the hero's reveal (M3). */
  intro?: boolean
  button?: { href: string; label: string }
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

/** One block of copy: a two-line headline and the copy column under it. */
export function CopyState({ l1, l2, text, headingLevel, first = false, last = false, intro = false, button, children, ref }: CopyStateProps) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  let index = 0
  // every word is its own span, numbered across both lines
  const words = (line: string) =>
    line.split(' ').map((word) => {
      const at = index++
      return (
        <Fragment key={at}>
          {at > 0 && ' '}
          <span data-word="" className={styles.word} style={{ '--i': at } as CSSProperties}>
            {word}
          </span>
        </Fragment>
      )
    })

  return (
    <section
      ref={ref}
      className={`${styles.block} ${first ? styles.first : ''} ${last ? styles.last : ''} ${intro ? styles.intro : ''}`}
    >
      <Heading className={styles.heading}>
        <span className={`trim sans ${styles.l1}`}>{words(l1)}</span>
        <span className={`trim serif ${styles.l2}`}>{words(l2)}</span>
      </Heading>
      <div data-detail="" className={styles.detail}>
        <p className={styles.text}>{text}</p>
        {button && (
          <a className={styles.button} href={button.href} data-cursor-label="Enter">
            {button.label}
          </a>
        )}
        {children}
      </div>
    </section>
  )
}
