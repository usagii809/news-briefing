import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { bundle, readNews } from "./scripts/news.mjs";

// 버전: package.json의 version 그대로 (하루살이 · 부자와 같은 방식)
const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };
const sha = (process.env.GITHUB_SHA || (() => {
  try { return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return "local"; }
})()).slice(0, 7);
const version = `v${pkg.version}`;
const builtAt = Date.now();
const newsDir = fileURLToPath(new URL("./news", import.meta.url));

/** 앱이 새 버전인지 볼 때 읽는 파일 (src/lib/version.ts) */
const versionFile = (): Plugin => ({
  name: "version-file",
  apply: "build",
  writeBundle(opts) {
    writeFileSync(resolve(opts.dir || "dist", "version.json"), JSON.stringify({ version, sha, builtAt }));
  }
});

/** news/날짜.json → 배포 결과의 data/ (scripts/news.mjs). 잘못된 파일이 있으면 빌드가 멈춰서 전날 화면이 그대로 남아요 */
const newsFiles = (): Plugin => ({
  name: "news-files",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const m = /\/data\/([^?]+)/.exec(req.url || "");
      const file = m && (bundle(readNews(newsDir)) as Record<string, string>)[m[1]];
      if (!file) { next(); return; }
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(file);
    });
  },
  writeBundle(opts) {
    for (const [name, text] of Object.entries(bundle(readNews(newsDir)) as Record<string, string>)) {
      const to = resolve(opts.dir || "dist", "data", name);
      mkdirSync(dirname(to), { recursive: true });
      writeFileSync(to, text);
    }
  }
});

// GitHub Pages(usagii809.github.io/news-briefing/) 하위 경로에서도 동작하도록 상대 경로로 빌드
export default defineConfig({
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_SHA__: JSON.stringify(sha),
    __APP_BUILT_AT__: JSON.stringify(builtAt)
  },
  plugins: [
    react(),
    versionFile(),
    // index.html에 버전을 적어둬요. 새로고침하면 어느 버전이 열릴지 미리 보려고 (src/lib/version.ts)
    { name: "html-version", transformIndexHtml: (html: string) => html.replace("%APP_VERSION%", version) },
    newsFiles(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false, // main.tsx에서 직접 등록해요
      includeAssets: ["apple-touch-icon.png", "favicon.svg"],
      manifest: {
        name: "뉴스 브리핑",
        short_name: "뉴스 브리핑",
        description: "매일 아침 올라오는 뉴스 브리핑",
        lang: "ko",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#fafbfa",
        theme_color: "#1f5a57",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg}"],
        // 로그인 코드(Firebase)는 커서 로그인한 기기만 받아요
        globIgnores: ["**/node_modules/**/*", "**/assets/sync-*.js"],
        navigateFallback: "index.html",
        runtimeCaching: [
          // 뉴스: 주소에 내용 번호(?v=)가 붙어 있어서 한 번 받으면 다시 안 받아요. 지하철에서 끊겨도 읽던 날은 보여요
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.includes("/data/") && url.searchParams.has("v"),
            handler: "CacheFirst",
            options: { cacheName: "news", expiration: { maxEntries: 200 }, cacheableResponse: { statuses: [200] } }
          },
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.includes("/assets/sync-"),
            handler: "CacheFirst",
            options: { cacheName: "sync-code", expiration: { maxEntries: 2 }, cacheableResponse: { statuses: [200] } }
          },
          // 기사 속 바탕 지도(src/maps): 지도가 있는 기사를 열 때만 받고, 한 번 받으면 기기에 남겨요
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/assets\/[^/]+\.json$/.test(url.pathname),
            handler: "CacheFirst",
            options: { cacheName: "maps", expiration: { maxEntries: 30 }, cacheableResponse: { statuses: [200] } }
          },
          // 글꼴(Pretendard): 주소에 버전이 박혀 있어서 한 번 받으면 다시 안 받아요
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard@/,
            handler: "CacheFirst",
            options: { cacheName: "font-files", expiration: { maxEntries: 150, maxAgeSeconds: 31536000 }, cacheableResponse: { statuses: [200] } }
          }
        ]
      }
    })
  ],
  test: { include: ["src/**/*.test.ts"] }
});
