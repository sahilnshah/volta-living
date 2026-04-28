import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#f5f5f7',
          card: '#ffffff',
          hover: '#f0f0f2',
          border: '#d2d2d7',
        },
        content: {
          DEFAULT: '#1d1d1f',
          muted: '#6e6e73',
          faint: '#86868b',
        },
      },
    },
  },
  plugins: [],
};

export default config;
