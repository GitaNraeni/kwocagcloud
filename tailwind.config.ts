import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#0a0a0a",
        card: "#18181b",
        primary: {
          DEFAULT: "#f59e0b",
          foreground: "#0a0a0a",
        },
        accent: {
          DEFAULT: "#ff6b00",
          foreground: "#ffffff",
        },
        muted: {
          DEFAULT: "#27272a",
          foreground: "#a1a1aa",
        },
        border: "#27272a",
        destructive: {
          DEFAULT: "#ef4444",
          foreground: "#ffffff",
        },
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      animation: {
        "glow": "glow 2s ease-in-out infinite alternate",
      },
      keyframes: {
        glow: {
          "0%": { boxShadow: "0 0 5px #f59e0b33, 0 0 10px #f59e0b22" },
          "100%": { boxShadow: "0 0 10px #f59e0b55, 0 0 20px #f59e0b33" },
        },
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
