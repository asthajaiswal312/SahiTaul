/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#17231c',
        leaf: '#168344',
        mint: '#eef7ef',
        amber: '#f6b73c',
        cream: '#fbfaf4',
      },
    },
  },
  plugins: [],
}
