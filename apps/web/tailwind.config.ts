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
        canvas: 'var(--color-canvas)',
        surface: 'var(--color-surface)',
        'surface-upload': 'var(--color-surface-upload)',
        'surface-upload-hover': 'var(--color-surface-upload-hover)',
        foreground: 'var(--color-foreground)',
        'foreground-muted': 'var(--color-foreground-muted)',
        primary: 'var(--color-primary)',
        'primary-hover': 'var(--color-primary-hover)',
        success: 'var(--color-success)',
        'border-default': 'var(--color-border-default)',
        'border-strong': 'var(--color-border-strong)',
        'border-upload': 'var(--color-border-upload)',
        selection: 'var(--color-selection)',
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
