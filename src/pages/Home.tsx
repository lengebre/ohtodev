import { EXPLORERS } from '@/constants/explorers';
import { GITHUB_LINKS } from '@/constants/site';
import { Link } from 'react-router-dom';

export default function Home(): React.ReactElement {
  return (
    <div className="min-h-screen bg-[var(--theme-bg)] text-[var(--theme-text)] text-[15px] leading-relaxed font-sans">
      <div className="mx-auto max-w-[720px] px-8 py-16 pb-24">
        <header className="mb-12">
          <div className="font-mono text-[0.65rem] uppercase tracking-widest text-[var(--theme-dim)] mb-3">
            Reference · Explorers
          </div>
          <h1 className="text-[clamp(1.75rem,4vw,2.5rem)] font-medium tracking-tight leading-tight mb-2.5">
            ohtodev
          </h1>
          <p className="text-base text-[var(--theme-muted)] font-light">
            Bash &amp; dev tools explorers — interactive concept guides with code samples and live demos. Pick a topic below.
          </p>
        </header>

        <ul className="flex flex-col gap-3 list-none">
          {EXPLORERS.map(({ path, label, sub, color, icon }) => (
            <li key={path}>
              <Link
                to={path}
                className="block rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-6 py-5 no-underline text-inherit transition-[border-color,transform] duration-150 hover:-translate-y-px hover:border-[var(--card-color)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--card-color)]"
                style={{ ['--card-color' as string]: color }}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className="font-mono shrink-0 leading-none text-[var(--theme-text)]"
                    style={{
                      fontSize: icon.length > 2 ? 18 : 24,
                      color,
                    }}
                  >
                    {icon}
                  </span>
                  <div>
                    <div
                      className="font-mono text-sm font-medium mb-1"
                      style={{ color }}
                    >
                      {label}
                    </div>
                    <div className="text-[0.9rem] text-[var(--theme-muted)] font-light leading-snug">
                      {sub}
                    </div>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <footer className="mt-12 font-mono text-[11px] text-[var(--theme-dim)] tracking-wide space-y-2">
          <p>
            <a
              href={GITHUB_LINKS.stars}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--theme-muted)] hover:text-[var(--theme-text)] underline underline-offset-2"
            >
              Star on GitHub
            </a>
            {' · '}
            <a
              href={GITHUB_LINKS.issues}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--theme-muted)] hover:text-[var(--theme-text)] underline underline-offset-2"
            >
              Issues
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}
