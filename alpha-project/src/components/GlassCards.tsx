import type { Ref } from 'react'
import styles from './GlassCards.module.css'

const CARDS = [
  {
    title: 'Intelligence',
    text: 'AI systems built around real workflows, decisions and measurable outcomes.',
  },
  {
    title: 'Infrastructure',
    text: 'Scalable foundations that connect products, data and teams without adding complexity.',
  },
]

/** The two frosted-glass cards of the final screen. */
export function GlassCards({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className={styles.cards}>
      {CARDS.map((card, at) => (
        <article key={card.title} className={`${styles.card} ${at === 0 ? styles.left : styles.right}`}>
          <canvas data-blur="24" className={styles.glass} aria-hidden="true" />
          <div className={styles.textBox}>
            <h3 className={styles.title}>{card.title}</h3>
            <p className={styles.text}>{card.text}</p>
          </div>
        </article>
      ))}
    </div>
  )
}
