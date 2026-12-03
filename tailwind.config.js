/** Design tokens carried over from the original Sales Command Center stylesheet. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0B1B2B', 2: '#2A3B4D', 3: '#5B6B7E', 4: '#8A99AB' },
        rule: { DEFAULT: '#E4E8EE', 2: '#C8D1DC' },
        surface: { DEFAULT: '#FFFFFF', 2: '#F6F7F9', 3: '#EEF1F5' },
        canvas: '#F0F2F6',
        brand: { DEFAULT: '#0E5D44', 2: '#0A4332', tint: '#E7F0EC' },
        navy: { DEFAULT: '#0B2545', 2: '#0E2C52' },
        pos: { DEFAULT: '#2E8B57', tint: '#E6F4EC', ink: '#1E6B3F' },
        warn: { DEFAULT: '#E0A33E', tint: '#FBF1DE', ink: '#8A6418' },
        neg: { DEFAULT: '#C9445F', tint: '#FBE9ED', ink: '#A6293F' },
        info: '#3D8CC9',
      },
      fontFamily: {
        sans: ['"DM Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', '"SF Mono"', 'Menlo', 'monospace'],
      },
      borderRadius: { card: '9px', chip: '6px' },
      boxShadow: {
        card: '0 1px 0 rgba(11,27,43,.04), 0 1px 3px rgba(11,27,43,.06)',
        pop: '0 4px 16px rgba(11,27,43,.10)',
      },
    },
  },
  plugins: [],
};
