# Stage 1: build your React app into static files.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build            # Vite writes the result to /app/dist

# Stage 2: serve those files with Caddy, which also gets the HTTPS certificate automatically.
FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
