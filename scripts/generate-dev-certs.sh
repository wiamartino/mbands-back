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
chmod 600 "$DIR/private-key.pem"
echo "Wrote $DIR/certificate.pem and $DIR/private-key.pem"
