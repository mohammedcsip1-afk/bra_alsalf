import type { Config } from 'tailwindcss'

const config: Config = {
    content: [
        './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
        './src/components/**/*.{js,ts,jsx,tsx,mdx}',
        './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    ],
    theme: {
        extend: {
            colors: {
                game: {
                    purple: {
                        light: '#9D7CFE',
                        DEFAULT: '#7C4DFF',
                        dark: '#6236FF',
                    },
                    yellow: {
                        light: '#FFD54F',
                        DEFAULT: '#FFC107',
                        dark: '#FFA000',
                    },
                    blue: {
                        light: '#64B5F6',
                        DEFAULT: '#2196F3',
                        dark: '#1976D2',
                    }
                }
            },
            backgroundImage: {
                'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
                'gradient-conic':
                    'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
            },
        },
    },
    plugins: [],
}
export default config
