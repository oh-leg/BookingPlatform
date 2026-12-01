import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/*
 * SPA собирается в статику и раздаётся nginx'ом из контейнера.
 * В dev-режиме запросы проксируются на шлюз и Keycloak, чтобы приложение
 * работало с тем же набором путей (/api, /notificationHub, /auth), что и в кластере.
 *
 * Адреса можно переопределить переменными окружения:
 *   VITE_DEV_GATEWAY  — YARP-шлюз (по умолчанию http://localhost:5000)
 *   VITE_DEV_KEYCLOAK — Keycloak (по умолчанию http://localhost:8081, как при port-forward)
 */
const gatewayTarget = process.env.VITE_DEV_GATEWAY ?? 'http://localhost:5000';
const keycloakTarget = process.env.VITE_DEV_KEYCLOAK ?? 'http://localhost:8081';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist'
  },
  server: {
    port: 8321,
    proxy: {
      // Префикс /auth срезается: Keycloak рекламирует себя как /auth/realms/...
      '/auth': {
        target: keycloakTarget,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/auth/, '')
      },
      // Весь API идёт через YARP: он проверяет JWT и проксирует в микросервисы.
      '/api': {
        target: gatewayTarget,
        changeOrigin: true
      },
      // SignalR: ws обязателен, иначе браузер получит index.html вместо апгрейда.
      '/notificationHub': {
        target: gatewayTarget,
        changeOrigin: true,
        ws: true
      }
    }
  }
});
