/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#12172B', soft: '#444B68', faint: '#7A819B' },
        paper: { DEFAULT: '#F4F6FA', card: '#FFFFFF', line: '#E1E5EF' },
        signal: { DEFAULT: '#2347F5', dark: '#1A37C4', tint: '#E8EDFF' },
        marigold: { DEFAULT: '#FFB020', tint: '#FFF4DC', ink: '#7A4B00' },
        ok: { DEFAULT: '#12805C', tint: '#E1F5EC' },
        danger: { DEFAULT: '#C62F3E', tint: '#FDE8EA' },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: { stub: '0 18px 40px -18px rgba(18,23,43,.35)' },
    },
  },
  plugins: [],
};
