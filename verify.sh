#!/usr/bin/env bash
set -euo pipefail
project=$PWD
cd "$(mktemp -d)"
root=$PWD
entry=build/scripts/standalone/entrypoint.sh
mkdir -p "$(dirname "$entry")"
curl -fsSL "https://raw.githubusercontent.com/Euro-Office/DocumentServer/f7805acb6ed4bf88dd3323ad1000d1ef0d8a7d36/$entry" -o "$entry"
curl -fsSL 'https://raw.githubusercontent.com/Euro-Office/document-server-package/7b991e7fa271bb2ae512b8b23526ca250ac291a8/common/documentserver/nginx/ds-ssl.conf.tmpl.m4' -o package.tmpl
export SSL_CERTIFICATE_PATH="$root/server.pem" SSL_KEY_PATH="$root/server.key"
export SSL_CA_PATH="$root/client authority.pem" SSL_VERIFY_CLIENT=on
export NGINX_DS_SSL_TMPL="$root/test.tmpl" NGINX_DS_CONF="$root/nginx.conf"
export ONLYOFFICE_HTTPS_HSTS_ENABLED=false
{
  echo "pid $root/nginx.pid; error_log stderr; events {} http { access_log off; server { listen 127.0.0.1:18443 ssl;"
  sed -nE '/^  ssl_(certificate|certificate_key|verify_client) /p' package.tmpl
  echo 'location / { return 200 ok; } } }'
} > "$NGINX_DS_SSL_TMPL"
render() {
  sed -n '/^if \[ -n "${SSL_CERTIFICATE_PATH:-}"/,/^fi$/p' "$entry" > render.sh
  grep -q 'SSL enabled' render.sh
  bash -e render.sh
}
openssl req -x509 -newkey rsa:2048 -nodes -subj /CN=localhost -addext 'subjectAltName=IP:127.0.0.1' -days 1 -keyout server.key -out server.pem 2>/dev/null
for ca in trusted other; do
  openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=$ca" -keyout "$ca.key" -out "$ca.pem" 2>/dev/null
  openssl req -new -newkey rsa:2048 -nodes -subj "/CN=client-$ca" -keyout "client-$ca.key" -out "$ca.csr" 2>/dev/null
  openssl x509 -req -in "$ca.csr" -CA "$ca.pem" -CAkey "$ca.key" -CAcreateserial -days 1 -out "client-$ca.pem" 2>/dev/null
done
cp trusted.pem "$SSL_CA_PATH"
render
if nginx -t -p "$root" -c "$NGINX_DS_CONF" 2>baseline.log; then exit 1; fi
grep -F 'no ssl_client_certificate for ssl_verify_client' baseline.log
patch -p1 < "$project/issue-515.patch"
( unset SSL_CA_PATH; export SSL_VERIFY_CLIENT=off; render; nginx -t -p "$root" -c "$NGINX_DS_CONF" )
if ( export SSL_CA_PATH="$root/missing"; render ); then exit 1; fi
render
nginx -t -p "$root" -c "$NGINX_DS_CONF"
nginx -p "$root" -c "$NGINX_DS_CONF"
trap 'nginx -p "$root" -c "$NGINX_DS_CONF" -s quit' EXIT
check() {
  local expected=$1
  shift
  local status
  status=$(curl --noproxy '*' --silent --show-error --cacert server.pem -o /dev/null -w '%{http_code}' "$@" https://127.0.0.1:18443/)
  echo "HTTP $status (expected $expected)"
  test "$status" = "$expected"
}
check 200 --cert client-trusted.pem --key client-trusted.key
check 400 --cert client-other.pem --key client-other.key
check 400
