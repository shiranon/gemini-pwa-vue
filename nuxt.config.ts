// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // Nuxt がインラインスクリプトと import map を出力する。
  // jsDelivr は browser-image-compression が Web Worker 内で読み込むスクリプト
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net/npm/browser-image-compression@2.0.2/dist/browser-image-compression.js",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  // AIプロバイダーに加え、利用者が設定した任意の Ollama の URL (http または https) に接続する
  "connect-src 'self' data: blob: https: http:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export default defineNuxtConfig({
  srcDir: 'app',
  modules: ['@nuxt/eslint', '@pinia/nuxt', '@pinia-plugin-persistedstate/nuxt', '@vite-pwa/nuxt', 'shadcn-nuxt'],

  devtools: { enabled: process.env.NODE_ENV === 'development' },

  ssr: false,

  app: {
    head: {
      title: process.env.NODE_ENV === 'development' ? `Gemini PWA Vue (${process.env.NODE_ENV})` : 'Gemini PWA Vue',
      meta: [
        { name: 'description', content: 'Gemini PWA Vue' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
      link: [{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }],
    },
  },

  runtimeConfig: {
    public: {
      persistedState: {
        cookieOptions: {},
      },
    },
  },
  compatibilityDate: '2025-09-16',

  // 開発サーバーの HMR と DevTools を妨げないよう、本番ビルドだけに付ける
  $production: {
    routeRules: {
      '/**': {
        headers: {
          'Content-Security-Policy': CONTENT_SECURITY_POLICY,
          'X-Frame-Options': 'DENY',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
        },
      },
    },
  },

  nitro: {
    prerender: {
      routes: ['/'],
      crawlLinks: true,
      ignore: ['/components-test'],
    },
    vercel: {
      functions: { maxDuration: 30 },
    },
  },

  typescript: {
    tsConfig: {
      // Nuxt 4 のデフォルト対象に含まれないディレクトリも型検査する
      include: ['../types/**/*', '../tests/**/*', '../scripts/**/*'],
      exclude: ['service-worker'],
      compilerOptions: {
        noImplicitReturns: true,
        noFallthroughCasesInSwitch: true,
        allowUnreachableCode: false,
        types: ['bun-types', 'web'],
      },
    },
    typeCheck: true,
  },
  css: ['~/assets/css/main.css'],
  pwa: {
    strategies: 'injectManifest',
    srcDir: 'service-worker',
    filename: 'sw.ts',
    registerType: 'prompt',
    injectRegister: false,

    pwaAssets: {
      disabled: false,
      config: true,
    },

    manifest: {
      id: '/',
      name: 'Gemini PWA Vue',
      short_name: 'GPV',
      description: 'Gemini PWA Vue',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#ffffff',
      icons: [
        {
          src: 'pwa-64x64.png',
          sizes: '64x64',
          type: 'image/png',
        },
        {
          src: 'pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
        },
        {
          src: 'maskable-icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
      theme_color: '#ffffff',
      display_override: ['standalone'],
    },

    injectManifest: {
      globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
    },

    devOptions: {
      enabled: true,
      suppressWarnings: true,
      navigateFallback: '/',
      navigateFallbackAllowlist: [/^\/$/],
      type: 'module',
    },

    registerWebManifestInRouteRules: true,

    client: {
      periodicSyncForUpdates: 3600,
      installPrompt: true,
    },
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      cssCodeSplit: false,
    },
  },
})
