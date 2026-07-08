/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./app.tsx",
    "./main.tsx"
  ],
  theme: {
    extend: {
      animation: {
        'spin-slow': 'spin 8s linear infinite',
      }
    },
  },
  plugins: [],
}
