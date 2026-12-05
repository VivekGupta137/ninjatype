// @ts-check
import { defineConfig } from "astro/config";
import path from "node:path"; // Import the path module
import { fileURLToPath } from "node:url";

// ESM-safe __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import react from "@astrojs/react";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import compress from "@playform/compress";
import partytown from "@astrojs/partytown";
import rehypeExternalLinks from "rehype-external-links";
import rehypeSlug from "rehype-slug";
import { VitePWA } from "vite-plugin-pwa";
import Icons from "unplugin-icons/vite";
import tailwindcss from "@tailwindcss/vite";
import { shareImageDev } from './scripts/share-image-dev.mjs';

// Builds/checks and dev servers must not overwrite each other's optimized
// dependencies. Each local port also needs its own cache.
const portArgumentIndex = process.argv.indexOf("--port");
const devCachePort =
    process.argv.find((argument) => argument.startsWith("--port="))?.slice(7) ??
    (portArgumentIndex >= 0 ? process.argv[portArgumentIndex + 1] : "4347");
const dependencyCache = process.argv.includes("dev")
    ? `dev-${devCachePort}`
    : process.argv.includes("build") ? "build" : "tools";

// https://astro.build/config
export default defineConfig({
    site: "https://www.ninjatype.com",
    trailingSlash: "always",
    // English stays at the root (prefixDefaultLocale: false) so existing
    // rankings are untouched. Translated trees live at /de/, /fr/, etc.
    // See plan/international-expansion.md for the phased rollout.
    i18n: {
        defaultLocale: "en",
        locales: ["en", "de", "fr", "it", "nl", "no", "da", "sv", "ja", "ar"],
        routing: { prefixDefaultLocale: false },
    },
    server: { host: "127.0.0.1", port: 4347 },
    integrations: [
        react(),
        mdx(),
        sitemap({
            filter: (page) => !page.endsWith("/hacker/") && !page.includes("/blog/preview/") && !/\/(?:multiplayer|online|share|components|history|settings|account|pro|training|custom-themes|learn\/custom|classroom|email|classroom\/challenge|teacher\/(?:dashboard|student|challenges|settings))\/?$/.test(page),
            i18n: {
                defaultLocale: "en",
                locales: {
                    en: "en",
                    de: "de",
                    fr: "fr",
                    it: "it",
                    nl: "nl",
                    no: "no",
                    da: "da",
                    sv: "sv",
                    ja: "ja",
                    ar: "ar",
                },
            },
        }),
        compress({
            CSS: true,
            // Astro already minifies HTML while preserving React hydration markers.
            HTML: false,
            Image: true,
            JavaScript: true,
            SVG: true,
        }),
        partytown({
            config: {
                forward: ["dataLayer.push", "sa_event"],
            },
        }),
    ],
    output: "static",
    prefetch: {
        prefetchAll: true,
        defaultStrategy: "hover",
    },

    markdown: {
        rehypePlugins: [
            rehypeSlug,
            [
                rehypeExternalLinks,
                {
                    target: "_blank",
                    rel: ["noopener", "noreferrer"],
                },
            ],
        ],
    },

    vite: {
        server: {
            strictPort: true,
            proxy: {
                // Account worker (`bun run dev:account`, Cloudflare Pages Functions); keeps cookies same-origin in dev.
                // Astro requires a trailing slash in dev (accountApi adds it); the function normalises the slash.
                "/api/auth": { target: "http://127.0.0.1:8788", changeOrigin: true, },
                "/api/billing": { target: "http://127.0.0.1:8788", changeOrigin: true },
                "/api/advertiser": { target: "http://127.0.0.1:8788", changeOrigin: true },
                "/api/sync": { target: "http://127.0.0.1:8788", changeOrigin: true },
                "/api/learn-sync": { target: "http://127.0.0.1:8788", changeOrigin: true },
                "/api/me": { target: "http://127.0.0.1:8788", changeOrigin: true, },
                // Email worker (`bun run dev:email`); the worker normalises the trailing slash.
                "/api/email": { target: "http://127.0.0.1:8789", changeOrigin: true },
                "/api/multiplayer": {
                    target: "http://127.0.0.1:8787",
                    // Change Host, while keeping the browser's Origin for the Worker allowlist.
                    changeOrigin: true,
                    // Astro requires / in dev; the Worker uses canonical API paths.
                    rewrite: (requestPath) => requestPath.replace(/\/(?=\?|$)/, ""),
                    rewriteWsOrigin: false,
                    ws: true,
                },
            },
        },
        cacheDir: path.resolve(__dirname, "node_modules/.vite", dependencyCache),
        optimizeDeps: {
            include: ["@tanstack/react-table", "@nanostores/query", "@nanostores/react"],
        },
        plugins: [
            shareImageDev(),
            tailwindcss(),
            Icons({
                compiler: "jsx",
                jsx: "react",
            }),

            VitePWA({
                registerType: "autoUpdate",
                includeAssets: [
                    "favicon.ico",
                    "robots.txt",
                    "fonts/**",
                    "themes/**",
                ],
                manifest: false, // Use existing manifest.json
                workbox: {
                    // Pages are not precached: a precached page kept serving the previous deploy's HTML (and so its
                    // old /_astro/*.css) until the new worker took over. Pages load network-first and fall back to the
                    // last copy offline; hashed assets stay precached.
                    navigateFallback: null,
                    globPatterns: ["**/*.{js,css,png,jpg,svg,woff2}"],
                    // Theme CSS is requested as /themes/x.css?v=<hash> (themeHref); match the precached file without the version.
                    ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/],
                    runtimeCaching: [
                        {
                            urlPattern: ({ request, url }) => request.mode === "navigate" && !url.pathname.startsWith("/api/"),
                            handler: "NetworkFirst",
                            options: {
                                cacheName: "pages",
                                networkTimeoutSeconds: 4,
                                expiration: { maxEntries: 60 },
                            },
                        },
                        {
                            urlPattern: /^https:\/\/fonts\.googleapis\.com/,
                            handler: "CacheFirst",
                            options: {
                                cacheName: "google-fonts-stylesheets",
                                expiration: {
                                    maxEntries: 10,
                                    maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                                },
                            },
                        },
                        {
                            urlPattern: /^https:\/\/fonts\.gstatic\.com/,
                            handler: "CacheFirst",
                            options: {
                                cacheName: "google-fonts-webfonts",
                                expiration: {
                                    maxEntries: 30,
                                    maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
                                },
                            },
                        },
                        {
                            urlPattern: /^https:\/\/www\.googletagmanager\.com/,
                            handler: "NetworkFirst",
                            options: {
                                cacheName: "google-analytics",
                                networkTimeoutSeconds: 3,
                            },
                        },
                    ],
                },
            }),
        ],
        resolve: {
            alias: {
                "@": path.resolve(__dirname, "./src"), // Alias '@' to the 'src' directory
                "#root": path.resolve(__dirname, "./"), // Alias '#root' to the project root
            },
        },
    },
});
