/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#0EA5E9",
          10: "rgba(14,165,233,0.10)",
          hover: "#0284C7",
        },
        background: "#F8FAFC",
        surface: "#FFFFFF",
        border: "#E2E8F0",
        "text-high": "#0F172A",
        "text-low": "#64748B",
        danger: {
          DEFAULT: "#EF4444",
          hover: "#C72424",
        },
        success: {
          DEFAULT: "#22C55E",
          hover: "#26A254",
        },
        warning: "#F59E0B",
      },
      fontSize: {
        display: ["3rem", { lineHeight: "110%", fontWeight: "700" }],
        "heading-1": ["1.5rem", { lineHeight: "120%", fontWeight: "600" }],
        "heading-2": ["1.125rem", { lineHeight: "130%", fontWeight: "600" }],
        base: ["1rem", { lineHeight: "150%", fontWeight: "400" }],
        caption: ["0.875rem", { lineHeight: "140%", fontWeight: "400" }],
      },
      borderRadius: {
        sm: "8px",
        md: "16px",
        full: "999px",
      },
    },
  },
  plugins: [],
};