/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  mode: "jit",
  theme: {
    extend: {
      fontFamily: {
        display: ["Syne", "sans-serif"],
        sans: ["Plus Jakarta Sans", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      colors: {
        primary: "#09090B",
        secondary: "#A8A29E",
        tertiary: "#121110",
        "black-100": "#141210",
        "black-200": "#0E0D0C",
        "white-100": "#F5F0E6",
        amberAccent: "#FF7A1A",
        brass: "#E8B86D",
      },
      boxShadow: {
        card: "0px 35px 120px -15px #141210",
      },
      opacity: {
        "12": "0.12",
        "15": "0.15",
        "35": "0.35",
        "45": "0.45",
        "65": "0.65",
        "85": "0.85",
      },
      screens: {
        xs: "450px",
      },
    },
  },
  plugins: [],
};
