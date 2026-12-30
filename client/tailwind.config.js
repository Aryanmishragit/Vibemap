/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0D0D12',
        surface: '#16161F',
        'neon-purple': '#A855F7',
        'sunset-coral': '#FB7185',
        'electric-mint': '#34D399',
        'amber-glow': '#FBBF24',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-purple': '0 0 24px rgba(168, 85, 247, 0.35)',
        'glow-coral': '0 0 24px rgba(251, 113, 133, 0.35)',
        'glow-mint': '0 0 24px rgba(52, 211, 153, 0.35)',
        'glow-amber': '0 0 24px rgba(251, 191, 36, 0.4)',
      },
    },
  },
  plugins: [],
};
