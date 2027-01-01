#!/bin/sh
# A certificate for the test site (shop.cjs), good for a day. Its root is trusted only by the simulator that gets it.
set -e
mkdir -p "$1" && cd "$1"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -keyout root.key -out root.pem -subj "/CN=Prism test root" -extensions v3_ca -config /dev/stdin 2>/dev/null <<C
[req]
distinguished_name=dn
[dn]
[v3_ca]
basicConstraints=critical,CA:TRUE
keyUsage=critical,keyCertSign
subjectKeyIdentifier=hash
C
openssl req -newkey rsa:2048 -nodes -keyout shop.key -out shop.csr -subj "/CN=shop.prism.test" 2>/dev/null
printf 'subjectAltName=DNS:shop.prism.test,DNS:id.prism.test,DNS:bank.test\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n' > shop.ext
openssl x509 -req -in shop.csr -CA root.pem -CAkey root.key -CAcreateserial -days 1 -extfile shop.ext -out shop.pem 2>/dev/null
