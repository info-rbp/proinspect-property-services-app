#!/usr/bin/env bash

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  printf 'Source this script in Bash: source scripts/dev/activate-toolchain.sh\n' >&2
  exit 2
fi

_proinspect_toolchain_bin="$(
  (
    set -euo pipefail

    script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
    repo_root="$(cd -- "$script_dir/../.." && pwd)"
    node_version="$(tr -d '[:space:]' < "$repo_root/.node-version")"
    pnpm_version="$(node -e 'process.stdout.write(JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).packageManager.split("@").at(-1))' "$repo_root/package.json")"
    mise_node="$(sed -n 's/^node = "\([^"]*\)"/\1/p' "$repo_root/.mise.toml")"
    mise_pnpm="$(sed -n 's/^pnpm = "\([^"]*\)"/\1/p' "$repo_root/.mise.toml")"

    if [[ "$mise_node" != "$node_version" || "$mise_pnpm" != "$pnpm_version" ]]; then
      printf 'Toolchain pins disagree across .node-version, .mise.toml and package.json.\n' >&2
      exit 1
    fi

    if ! command -v npm >/dev/null 2>&1; then
      printf 'npm is required to bootstrap the pinned user-local toolchain.\n' >&2
      exit 1
    fi

    cache_root="${XDG_CACHE_HOME:-$HOME/.cache}"
    toolchain_dir="${PROINSPECT_TOOLCHAIN_DIR:-$cache_root/proinspect/toolchains/node-$node_version-pnpm-$pnpm_version}"
    toolchain_bin="$toolchain_dir/node_modules/.bin"
    node_bin="$toolchain_bin/node"
    pnpm_bin="$toolchain_bin/pnpm"

    if [[ ! -x "$node_bin" || ! -x "$pnpm_bin" ]] ||
      [[ "$("$node_bin" --version 2>/dev/null || true)" != "v$node_version" ]] ||
      [[ "$(PATH="$toolchain_bin:$PATH" "$pnpm_bin" --version 2>/dev/null || true)" != "$pnpm_version" ]]; then
      mkdir -p "$toolchain_dir"
      npm install --prefix "$toolchain_dir" --no-save --no-package-lock --no-audit --no-fund \
        "node@$node_version" node-bin-setup@1.1.4 "pnpm@$pnpm_version" >&2
    fi

    if [[ ! -x "$node_bin" || ! -x "$pnpm_bin" ]]; then
      printf 'Toolchain install did not produce both executables; check npm lifecycle-script policy and registry access.\n' >&2
      exit 1
    fi

    actual_node="$("$node_bin" --version)"
    actual_pnpm="$(PATH="$toolchain_bin:$PATH" "$pnpm_bin" --version)"
    if [[ "$actual_node" != "v$node_version" || "$actual_pnpm" != "$pnpm_version" ]]; then
      printf 'Pinned toolchain verification failed (Node %s, pnpm %s).\n' "$actual_node" "$actual_pnpm" >&2
      exit 1
    fi

    printf '%s\n' "$toolchain_bin"
  )
)" || return 1

export PATH="$_proinspect_toolchain_bin:$PATH"
unset _proinspect_toolchain_bin
hash -r

printf 'Activated Node %s at %s\n' "$(node --version)" "$(command -v node)"
printf 'Activated pnpm %s at %s\n' "$(pnpm --version)" "$(command -v pnpm)"
