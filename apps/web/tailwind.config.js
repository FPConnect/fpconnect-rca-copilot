/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {colors: { brand: { navy: '#07172c', primary: '#18c8c0', 'primary-hover': '#39ddd5', focus: '#0a7f86' } }},
  },
  plugins: [],
};
