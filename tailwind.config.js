/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        shell: '#FAF8F5',
        card: '#FFFFFF',
        accent: '#E8524A',
        'accent-soft': '#FFF0EF',
        ink: '#1A1A1A',
        muted: '#888888',
        border: '#EEEEEE',
        success: '#22C55E',
        warning: '#F59E0B',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
      },
      boxShadow: {
        card: '0 2px 8px rgba(0, 0, 0, 0.04)',
        float: '0 10px 30px rgba(232, 82, 74, 0.12)',
      },
      borderRadius: {
        xl2: '12px',
      },
    },
  },
  plugins: [],
};
