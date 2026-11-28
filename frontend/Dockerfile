# Stage 1: Build Vite React SPA
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_API_URL=http://localhost:3000
ARG VITE_API_KEY=dev-api-key-change-me
ARG VITE_CDN_URL=http://localhost:8081
ARG VITE_SCHEMA=default
ARG API_KEY=""

ENV VITE_API_URL=$VITE_API_URL \
    VITE_API_KEY=$VITE_API_KEY \
    VITE_CDN_URL=$VITE_CDN_URL \
    VITE_SCHEMA=$VITE_SCHEMA \
    API_KEY=$API_KEY

RUN npm run build

# Stage 2: Serve static SPA with Nginx
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
