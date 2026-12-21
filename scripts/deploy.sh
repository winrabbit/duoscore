#!/usr/bin/env bash
# Build and deploy DuoScore to Cloudflare Pages and/or npm.
#
# Usage:
#   pnpm deploy              # Cloudflare Pages + npm
#   pnpm deploy:cf           # Cloudflare Pages only
#   pnpm deploy:npm          # npm only
#   bash scripts/deploy.sh [all|cloudflare|npm]
#
# Environment overrides:
#   DEPLOY_ALLOW_DIRTY=1     allow deploying from a dirty git tree
#   NPM_OTP=123456           npm 2FA one-time password (otherwise prompted when needed)
#   NPM_REGISTRY=...         npm registry (default: https://registry.npmjs.org)
#   CF_PAGES_PROJECT=...     Cloudflare Pages project (default: duoscore)
#   CF_PAGES_BRANCH=...      Cloudflare Pages branch (default: main)

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

STAGE_DIR=""
cleanup() {
  if [[ -n "$STAGE_DIR" ]]; then rm -rf "$STAGE_DIR"; fi
}
trap cleanup EXIT

TARGET="${1:-all}"
case "$TARGET" in
  all | cloudflare | cf | npm) ;;
  -h | --help | help)
    awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
    exit 0
    ;;
  *)
    echo "Unknown deploy target: $TARGET (expected all, cloudflare or npm)" >&2
    exit 1
    ;;
esac

LIVE_URL="https://duoscore.codists.space"
export WRANGLER_HIDE_BANNER="${WRANGLER_HIDE_BANNER:-true}"
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmjs.org}"
CF_PAGES_PROJECT="${CF_PAGES_PROJECT:-duoscore}"
CF_PAGES_BRANCH="${CF_PAGES_BRANCH:-main}"

# Publish in dependency order.
NPM_PACKAGE_DIRS=(core render player io editor plugins plugin-ornaments plugin-pitch plugin-duration embed react)

step() {
  printf '\n▶ %s\n' "$1"
}

if [[ "${DEPLOY_ALLOW_DIRTY:-0}" != "1" ]]; then
  if [[ -n "$(git status --porcelain)" ]]; then
    echo "Working tree is dirty. Commit your changes first, or run with DEPLOY_ALLOW_DIRTY=1." >&2
    exit 1
  fi
fi

step "Building workspace"
pnpm build

deploy_cloudflare() {
  step "Uploading landing page and docs to Cloudflare Pages ($CF_PAGES_PROJECT, branch $CF_PAGES_BRANCH)"
  STAGE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/duoscore-cf.XXXXXX")"
  mkdir -p "$STAGE_DIR/docs" "$STAGE_DIR/marketplace"
  cp -R apps/landing/dist/. "$STAGE_DIR/"
  cp -R apps/docs/.vitepress/dist/. "$STAGE_DIR/docs/"
  cp -R apps/marketplace/dist/. "$STAGE_DIR/marketplace/"
  pnpm exec wrangler pages deploy "$STAGE_DIR" \
    --project-name "$CF_PAGES_PROJECT" \
    --branch "$CF_PAGES_BRANCH" \
    --commit-dirty=true
  echo "Cloudflare Pages: $LIVE_URL"
}

npm_version_published() {
  local name="$1" version="$2"
  npm view "${name}@${version}" version --registry="$NPM_REGISTRY" >/dev/null 2>&1
}

npm_publish() {
  local dir="$1"
  shift
  (cd "packages/$dir" && pnpm publish "$@")
}

deploy_npm() {
  step "Publishing new package versions to npm ($NPM_REGISTRY)"

  local pending=()
  local dir name version
  for dir in "${NPM_PACKAGE_DIRS[@]}"; do
    name="$(node -p "require('./packages/$dir/package.json').name")"
    version="$(node -p "require('./packages/$dir/package.json').version")"
    if npm_version_published "$name" "$version"; then
      echo "• skip $name@$version (already published)"
    else
      echo "• queue $name@$version"
      pending+=("$dir")
    fi
  done

  if [[ ${#pending[@]} -eq 0 ]]; then
    echo "All package versions are already published on npm."
    echo "npm: https://www.npmjs.com/package/@duoscore/editor"
    return
  fi

  local otp="${NPM_OTP:-}"
  if [[ -z "$otp" && -t 0 ]]; then
    read -r -s -p "npm OTP for ${#pending[@]} package(s) (leave empty if not required): " otp
    echo
  fi

  local args=(--access public --registry="$NPM_REGISTRY" --no-git-checks)
  if [[ -n "$otp" ]]; then
    args+=(--otp="$otp")
  fi

  for dir in "${pending[@]}"; do
    name="$(node -p "require('./packages/$dir/package.json').name")"
    version="$(node -p "require('./packages/$dir/package.json').version")"
    if ! npm_publish "$dir" "${args[@]}"; then
      if [[ -t 0 ]]; then
        read -r -s -p "Publish failed for $name@$version. Enter a fresh npm OTP to retry (or leave empty to stop): " otp
        echo
        if [[ -n "$otp" ]]; then
          npm_publish "$dir" --access public --registry="$NPM_REGISTRY" --no-git-checks --otp="$otp"
          continue
        fi
      fi
      echo "Failed to publish $name@$version. Fix the issue and rerun this script; already published packages will be skipped." >&2
      exit 1
    fi
  done

  echo "npm: https://www.npmjs.com/package/@duoscore/editor"
}

case "$TARGET" in
  all)
    deploy_cloudflare
    deploy_npm
    ;;
  cloudflare | cf)
    deploy_cloudflare
    ;;
  npm)
    deploy_npm
    ;;
esac

printf '\n✅ Deploy complete.\n'
