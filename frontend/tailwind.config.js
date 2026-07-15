/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#030303",
        panel: "#09090b",
        accent: {
          green: "#10b981", // Neo4j green style
          purple: "#8b5cf6", // OpenAI purple
          blue: "#3b82f6",   // Vercel/Next blue
          pink: "#ec4899",   // Highlight/Particle accent
        }
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
      }
    },
  },
  plugins: [],
}
