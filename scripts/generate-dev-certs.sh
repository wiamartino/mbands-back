#!/bin/sh
# Generates a self-signed certificate for local HTTPS testing only.
# Never use these in production; mount real certificates instead.
set -eu
DIR="$(cd "$(dirname "$0")/.." && pwd)/certs"
mkdir -p "$DIR"
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
  -keyout "$DIR/private-key.pem" -out "$DIR/certificate.pem"
# Readable by everyone: the app container runs as a different user (ID
# 10001) and must read it. This is a throwaway key for localhost only; never
# do this with a real key (see the README's Production section)
chmod 644 "$DIR/private-key.pem"
echo "Wrote $DIR/certificate.pem and $DIR/private-key.pem"
