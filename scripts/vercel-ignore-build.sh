#!/usr/bin/env bash
# Vercel Ignored Build Step.
# Exit 0 to skip a deployment build; exit 1 to let Vercel build.
# Fail open (build) whenever Git history or the path comparison is unavailable.

set -u

if ! git rev-parse --verify 'HEAD^' >/dev/null 2>&1; then
  echo "No parent commit is available; proceeding with the build."
  exit 1
fi

watched_paths=(
  src
  public
  package.json
  package-lock.json
  npm-shrinkwrap.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  yarn.lock
  bun.lock
  bun.lockb
  .npmrc
  .nvmrc
  .node-version
  .vercelignore
  next.config.*
  middleware.*
  proxy.*
  instrumentation.*
  next-env.d.ts
  tsconfig*.json
  postcss.config.*
  tailwind.config.*
  eslint.config.*
  drizzle.config.*
  drizzle
  vercel.json
  scripts/vercel-ignore-build.sh
)

if git diff --quiet 'HEAD^' HEAD -- "${watched_paths[@]}"; then
  echo "No application or build-input changes detected; skipping the build."
  exit 0
else
  diff_status=$?
fi

if [[ "$diff_status" -eq 1 ]]; then
  echo "Application or build-input changes detected; proceeding with the build."
else
  echo "Git diff could not be evaluated (status $diff_status); proceeding with the build."
fi
exit 1
