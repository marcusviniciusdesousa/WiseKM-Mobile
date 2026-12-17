/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        background: "rgb(var(--color-background) / <alpha-value>)",
        surface: "rgb(var(--color-surface) / <alpha-value>)",
        "surface-alt": "rgb(var(--color-surface-alt) / <alpha-value>)",
        border: "rgb(var(--color-border) / <alpha-value>)",
        "text-high": "rgb(var(--color-text-high) / <alpha-value>)",
        "text-low": "rgb(var(--color-text-low) / <alpha-value>)",
        primary: "rgb(var(--color-primary) / <alpha-value>)",
        "primary-10": "rgb(var(--color-primary-10) / <alpha-value>)",
        success: "rgb(var(--color-success) / <alpha-value>)",
        warning: "rgb(var(--color-warning) / <alpha-value>)",
        danger: "rgb(var(--color-danger) / <alpha-value>)",
      },
      fontSize: {
        "heading-1": ["24px", { lineHeight: "32px", fontWeight: "700" }],
        "heading-2": ["18px", { lineHeight: "25px", fontWeight: "700" }],
        "heading-3": ["16px", { lineHeight: "22px", fontWeight: "600" }],
        body: ["15px", { lineHeight: "22px", fontWeight: "400" }],
        caption: ["14px", { lineHeight: "20px", fontWeight: "500" }],
        label: ["13px", { lineHeight: "18px", fontWeight: "600" }],
      },
      borderRadius: {
        sm: "10px",
        md: "16px",
        lg: "22px",
      },
    },
  },
  plugins: [],
};
