/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: "#FAF7F2",
        maroon: {
          DEFAULT: "#7A1C33",
          dark: "#5A1224",
          light: "#9B2945",
        },
        gold: {
          DEFAULT: "#C89B3C",
          light: "#E5C67B",
        },
        charcoal: "#2A1F24",
      },
      fontFamily: {
        serif: ['"Playfair Display"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Tamil"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
