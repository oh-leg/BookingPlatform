import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// SPA собирается в статику и раздаётся nginx'ом из контейнера;
// /api/*, /notificationHub и /auth/* обрабатывает YARP-шлюз (см. httproute в deploy/k8s).
export default defineConfig({
    plugins: [react()],
    build: {
        outDir: 'dist'
    },
    server: {
        port: 8321,
        proxy: {
            '/auth': {
                target: 'http://localhost:8081',
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/auth/, ''),
            },
            '/api/resources': {
                target: 'http://localhost:5000',
                changeOrigin: true,
            },
            // NotificationService: REST-часть и SignalR-хаб идут через YARP-шлюз (:5000).
            // ws: true обязателен — иначе браузер получит index.html вместо апгрейда.
            '/api/notifications': {
                target: 'http://localhost:5000',
                changeOrigin: true,
            },
            '/notificationHub': {
                target: 'http://localhost:5000',
                changeOrigin: true,
                ws: true,
            }
        }
    }
});
