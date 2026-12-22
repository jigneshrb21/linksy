# Build the Vite application in an isolated Node.js stage.
FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run lint && npm run build

# Serve the static build through an unprivileged Nginx process.
FROM nginxinc/nginx-unprivileged:1.29-alpine

USER root
RUN apk add --no-cache gettext \
    && mkdir -p /etc/nginx/templates \
    && chown -R 101:101 /etc/nginx/templates /etc/nginx/conf.d

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docker-entrypoint.sh /usr/local/bin/linksy-nginx-entrypoint
COPY --from=build /app/dist /usr/share/nginx/html

RUN chmod 0755 /usr/local/bin/linksy-nginx-entrypoint \
    && chown -R 101:101 /usr/share/nginx/html

USER 101
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/linksy-nginx-entrypoint"]
