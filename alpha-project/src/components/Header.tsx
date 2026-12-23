import { LOGO_URL, MENU_URL } from '../config'
import styles from './Header.module.css'

/** Logo, the glass link pill and the Menu buttons. `revealed` plays the intro. */
export function Header({ revealed }: { revealed: boolean }) {
  return (
    <header className={`${styles.header} ${revealed ? styles.revealed : ''}`}>
      <a className={styles.logoLink} href="#" aria-label="Alpha.Project">
        <img className={styles.logo} src={LOGO_URL} alt="" width="207.54" height="33" />
      </a>

      <div className={styles.controls}>
        <nav className={styles.pill} aria-label="Main">
          <canvas data-blur="16" className={styles.glass} aria-hidden="true" />
          <a className={`${styles.link} ${styles.active}`} href="#about">
            About
          </a>
          <a className={styles.link} href="#expertise">
            Expertise
          </a>
          <a className={styles.link} href="#projects">
            Projects
          </a>
        </nav>
        <div className={styles.pair}>
          <button type="button" className={styles.menu}>
            Menu
          </button>
          <button type="button" className={styles.round} aria-label="Open menu">
            <img src={MENU_URL} alt="" width="12" height="12" />
          </button>
        </div>
      </div>
    </header>
  )
}
