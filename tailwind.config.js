/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070B14',
          900: '#0B1120',
          850: '#0F172A',
          800: '#131C31',
          700: '#1C2A45',
          600: '#2A3B5C',
        },
        brand: {
          50: '#EFF5FF',
          100: '#DBE7FE',
          200: '#BFD4FE',
          300: '#93B8FD',
          400: '#6091FA',
          500: '#3B6CF6',
          600: '#254DEB',
          700: '#1D3BD8',
          800: '#1E32AF',
          900: '#1E2F8A',
        },
        violet: {
          450: '#8B5CF6',
          550: '#6D28D9',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.05), 0 1px 3px 0 rgba(15, 23, 42, 0.06)',
        lift: '0 8px 24px -6px rgba(15, 23, 42, 0.14), 0 2px 6px -2px rgba(15, 23, 42, 0.08)',
      },
    },
  },
  plugins: [],
};
