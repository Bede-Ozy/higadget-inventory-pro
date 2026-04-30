// /** @type {import('tailwindcss').Config} */
// export default {
//   content: [
//     "./index.html",
//     "./src/**/*.{js,ts,jsx,tsx}",
//   ],
//   theme: {
//     extend: {
//       colors: {
//         brand: {
//           purple: '#6B46C1', // Example primary
//           orange: '#ED8936', // Example accent
//           dark: '#1A202C',
//           light: '#F7FAFC'
//         }
//       }
//     },
//   },
//   plugins: [],
// }
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  safelist: [
    "bg-brand-light",
    "bg-brand-purple",
    "bg-brand-orange"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          purple: '#6B46C1',
          orange: '#ED8936',
          dark: '#1A202C',
          light: '#F7FAFC'
        }
      }
    },
  },
  plugins: [],
};