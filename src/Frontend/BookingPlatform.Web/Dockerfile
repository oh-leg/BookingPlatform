# --- сборка SPA (Vite + TypeScript) ---
FROM node:22-alpine AS build
WORKDIR /app
COPY src/Frontend/bookingplatform.web/package.json src/Frontend/bookingplatform.web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY src/Frontend/bookingplatform.web/ .
RUN npm run build

# --- раздача статики ---
FROM nginx:1.27-alpine
COPY src/Frontend/bookingplatform.web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80