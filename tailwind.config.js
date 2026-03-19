/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./templates/**/*.html", "./static/js/**/*.js"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        roboto: ["Roboto", "sans-serif"],
      },
      colors: {
        "bg-primary": "#0f0f0f",
        "bg-secondary": "#1a1a1a",
        "bg-tertiary": "#2a2a2a",
        accent: "#e94560",
        "accent-hover": "#d13a54",
        success: "#4ade80",
        warning: "#fbbf24",
      },
    },
  },
  plugins: [require("daisyui")],
  daisyui: {
    darkMode: "class",
    themes: ["night --default"],
  },
};
