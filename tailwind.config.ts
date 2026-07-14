import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#d9e6ff",
          200: "#b3ccff",
          300: "#84acff",
          400: "#5687ff",
          500: "#3763f4",
          600: "#2748d6",
          700: "#2038ac",
          800: "#1f318a",
          900: "#1e2c6e",
        },
      },
    },
  },
  plugins: [],
};

export default config;
