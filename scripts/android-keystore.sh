#!/usr/bin/env bash
# One-time setup: creates the Android release keystore and stores it as
# GitHub Actions secrets so CI signs every APK with the same key (required for
# installed apps to accept updates).
#
#   ./scripts/android-keystore.sh [output-dir]
#
# Needs: keytool (any JDK), openssl, and the GitHub CLI logged in (gh auth login).
# BACK UP the keystore file and password it prints — if they're lost, existing
# installs can't be updated and a Play Store listing can't be updated either.
set -euo pipefail

OUT_DIR="${1:-$HOME/.android-keystores}"
KEYSTORE="$OUT_DIR/cognivo-release.keystore"
ALIAS="cognivo"

mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR"
if [[ -e "$KEYSTORE" ]]; then
  echo "Refusing to overwrite existing $KEYSTORE" >&2
  exit 1
fi

# PKCS12 keystores use one password for the store and the key.
PASSWORD="$(openssl rand -base64 30 | tr -d '/+=' | cut -c1-32)"

keytool -genkeypair -v \
  -keystore "$KEYSTORE" -storetype PKCS12 \
  -alias "$ALIAS" -keyalg RSA -keysize 4096 -validity 10000 \
  -storepass "$PASSWORD" -keypass "$PASSWORD" \
  -dname "CN=Cognivo, O=Cognivo, C=US"
chmod 600 "$KEYSTORE"

base64 -w0 "$KEYSTORE" | gh secret set ANDROID_KEYSTORE_BASE64
printf '%s' "$PASSWORD" | gh secret set ANDROID_KEYSTORE_PASSWORD
printf '%s' "$PASSWORD" | gh secret set ANDROID_KEY_PASSWORD
printf '%s' "$ALIAS" | gh secret set ANDROID_KEY_ALIAS

echo
echo "Keystore:  $KEYSTORE"
echo "Alias:     $ALIAS"
echo "Password:  $PASSWORD"
echo
echo "GitHub secrets set. Save the keystore file and password in your password manager now."
