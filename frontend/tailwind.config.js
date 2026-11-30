/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Sora", "Inter", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"]
      },
      colors: {
        ink: { 950: "#050b14", 900: "#0a1424", 800: "#0f1d33", 700: "#16294a" },
        frost: { 50: "#f3f9ff", 100: "#e3f1ff", 200: "#bfe0ff", 300: "#8ccbff", 400: "#4fb0ff", 500: "#1f93f5", 600: "#0d74d6", 700: "#0b5cae" },
        ember: { 400: "#ffb454", 500: "#ff9a1f" }
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(79,176,255,.25), 0 10px 40px -10px rgba(31,147,245,.55)",
        card: "0 1px 2px rgba(10,20,36,.06), 0 12px 32px -12px rgba(10,20,36,.18)",
        deep: "0 30px 60px -20px rgba(5,11,20,.55)"
      },
      keyframes: {
        shimmer: { "100%": { transform: "translateX(100%)" } },
        shake: { "0%,100%": { transform: "translateX(0)" }, "20%,60%": { transform: "translateX(-8px)" }, "40%,80%": { transform: "translateX(8px)" } }
      },
      animation: { shake: "shake .45s ease-in-out" }
    }
  },
  plugins: []
};
