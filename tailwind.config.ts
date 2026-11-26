import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";
import typography from "@tailwindcss/typography";

/*
 * Brand palette. Legacy pages use Tailwind colour names (emerald, teal, blue, amber...).
 * Those names are remapped here so every page uses the same olive / sage / forest green /
 * beige palette. Red, rose, slate and gray are untouched (errors and neutrals).
 */
const forest = { 50: '#f1f5ef', 100: '#e2eadd', 200: '#c8d7c0', 300: '#a6bd9c', 400: '#7f9e74', 500: '#5f8256', 600: '#4a6a44', 700: '#3b5537', 800: '#30442e', 900: '#273826', 950: '#141f14' };
const sage = { 50: '#f2f5f2', 100: '#e3e9e4', 200: '#cbd6cd', 300: '#aabcad', 400: '#869e8a', 500: '#69836e', 600: '#536a58', 700: '#445648', 800: '#38463b', 900: '#2f3a32', 950: '#19201b' };
const olive = { 50: '#f6f6ea', 100: '#ebebd2', 200: '#d9d9ab', 300: '#c1c27c', 400: '#a7a958', 500: '#8b8e40', 600: '#6e7131', 700: '#565829', 800: '#464824', 900: '#3b3d21', 950: '#1f200f' };
const sand = { 50: '#faf6ec', 100: '#f2e9d3', 200: '#e5d3ab', 300: '#d6ba80', 400: '#c8a05c', 500: '#b38646', 600: '#976b39', 700: '#7a5431', 800: '#64452d', 900: '#533a28', 950: '#2e1f14' };

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px'
      }
    },
    extend: {
      colors: {
        forest, sage, olive, sand,
        emerald: forest, green: forest, teal: forest,
        cyan: sage, sky: sage, blue: sage, indigo: sage,
        lime: olive, purple: olive, violet: olive,
        amber: sand, yellow: sand, orange: sand,
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))'
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))'
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))'
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))'
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))'
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))'
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))'
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
          'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
          border: 'hsl(var(--sidebar-border))',
          ring: 'hsl(var(--sidebar-ring))'
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'monospace'],
        sans: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        lg: 'calc(var(--radius) + 2px)',
        md: 'var(--radius)',
        sm: 'calc(var(--radius) - 2px)'
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-in': {
          from: { transform: 'translateY(10px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'fade-in': 'fade-in 0.3s ease-out',
        'slide-in': 'slide-in 0.3s ease-out',
      },
      typography: {
        DEFAULT: {
          css: {
            maxWidth: 'none',
          },
        },
      },
    }
  },
  plugins: [
    animate,
    typography,
  ],
} satisfies Config;
