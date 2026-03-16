import { useTheme } from '@/contexts/ThemeContext';
import { GitHubLink } from '@/components/GitHubLink';

export function ThemeToggle(): React.ReactElement {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div
      className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] p-1 shadow-sm"
      role="group"
      aria-label="Theme and GitHub"
    >
      <GitHubLink />
      <span className="h-4 w-px bg-[var(--theme-border)]" aria-hidden />
      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-pressed={!isDark}
        aria-label="Light theme"
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          !isDark
            ? 'bg-[var(--theme-surface2)] text-[var(--theme-text)]'
            : 'text-[var(--theme-muted)] hover:text-[var(--theme-text)]'
        }`}
      >
        Light
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={isDark}
        aria-label="Dark theme"
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          isDark
            ? 'bg-[var(--theme-surface2)] text-[var(--theme-text)]'
            : 'text-[var(--theme-muted)] hover:text-[var(--theme-text)]'
        }`}
      >
        Dark
      </button>
    </div>
  );
}
