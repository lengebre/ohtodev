/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        // Match explorer design tokens for consistency
        surface: {
          DEFAULT: '#131620',
          light: '#191d2a',
        },
        muted: '#7a8499',
        dim: '#404859',
      },
    },
  },
  plugins: [],
};
