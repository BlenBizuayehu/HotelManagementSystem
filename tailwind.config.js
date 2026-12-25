/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './App.tsx', './pages/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './state/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: { 50: '#FCFAF5', 100: '#F7F2E8', 200: '#EEE6D6', 300: '#E2D6BF' },
        forest: { 50: '#EEF3EF', 100: '#DCE7DF', 300: '#93AE9A', 500: '#4E6F58', 600: '#3E5E4A', 700: '#2F4A3A', 800: '#23382B', 900: '#1A2A21' },
        brass: { 50: '#FAF4EA', 100: '#F2E6D0', 300: '#D7BC8C', 400: '#C6A774', 500: '#B08D57', 600: '#987443', 700: '#7A5C34' },
        charcoal: { 300: '#B3ADA3', 400: '#8E887E', 500: '#6B665D', 600: '#524E47', 700: '#3D3A35', 800: '#2B2925', 900: '#1F1D1A' },
        clay: { 50: '#FBEFEC', 100: '#F5DCD6', 500: '#B5523F', 600: '#9A4232' },
        amber: { 50: '#FCF5E6', 100: '#F7E7C4', 500: '#B7832A', 600: '#966A1F' },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(31, 29, 26, 0.04), 0 8px 24px -12px rgba(31, 29, 26, 0.12)',
        lift: '0 2px 4px rgba(31, 29, 26, 0.05), 0 18px 40px -18px rgba(31, 29, 26, 0.28)',
      },
      letterSpacing: { eyebrow: '0.18em' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'slide-in': { '0%': { transform: 'translateX(100%)' }, '100%': { transform: 'translateX(0)' } },
      },
      animation: {
        'fade-up': 'fade-up 0.35s ease-out both',
        'slide-in': 'slide-in 0.25s ease-out both',
      },
    },
  },
  plugins: [],
};
