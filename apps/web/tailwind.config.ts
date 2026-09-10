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
        canvas: '#F5F5F1',
        surface: '#FAFAF7',
        'surface-upload': '#FCF8F6',
        'surface-upload-hover': '#F8F0EC',
        foreground: '#2B2E2A',
        'foreground-muted': '#656960',
        primary: '#7A3B2E',
        'primary-hover': '#643025',
        success: '#5C6E5A',
        'border-default': '#E4E1D8',
        'border-strong': '#C9CDC4',
        'border-upload': '#C9B8B1',
        selection: '#DCE1D6',
      },
      fontFamily: {
        sans: ['"LINE Seed JP"', 'sans-serif'],
        display: ['Unbounded', '"LINE Seed JP"', 'sans-serif'],
        amount: ['Unbounded', '"LINE Seed JP"', 'sans-serif'],
      },
      spacing: {
        field: '1.25rem',
        section: '2.5rem',
        'control-x': '0.75rem',
        'control-y': '0.625rem',
        'layout-x': '1.25rem',
        'layout-x-wide': '2.5rem',
      },
      fontSize: {
        micro: '0.6875rem',
      },
      minWidth: {
        ledger: '47.5rem',
      },
      maxHeight: {
        modal: '90vh',
      },
      zIndex: {
        feedback: '60',
      },
    },
  },
  plugins: [],
};

export default config;
