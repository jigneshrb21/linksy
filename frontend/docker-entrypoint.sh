#!/bin/sh
set -eu

: "${BACKEND_URL:=http://backend:8080}"
export BACKEND_URL

envsubst '${BACKEND_URL}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
