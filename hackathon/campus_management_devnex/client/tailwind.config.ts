import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#000000',
        panel: '#0e0f2e',
        'panel-light': '#151745',
        primary: '#4fc3f2',
        accent: '#4b49d9',
        text: '#ffffff',
        muted: '#9aa0c7',
        success: '#34d399',
        warning: '#fbbf24',
        danger: '#f87171',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 24px rgba(79, 195, 242, 0.4)',
        'glow-indigo': '0 0 28px rgba(75, 73, 217, 0.45)',
      },
    },
  },
  plugins: [],
};

export default config;
