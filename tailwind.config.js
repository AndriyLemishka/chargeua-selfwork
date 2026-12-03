/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './*.html',
    './js/**/*.js',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#005EC9',
          accent: '#00B4D8',
          navy: '#0B132B',
        },
      },
    },
  },
  plugins: [],
};
