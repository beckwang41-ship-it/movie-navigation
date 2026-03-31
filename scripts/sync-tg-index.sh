#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DOMESTIC_HOST:-}" ]]; then
  echo "[sync-tg-index] DOMESTIC_HOST 未设置" >&2
  echo "示例: DOMESTIC_HOST=1.2.3.4 DOMESTIC_USER=root ./scripts/sync-tg-index.sh" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

DOMESTIC_USER="${DOMESTIC_USER:-root}"
DOMESTIC_PORT="${DOMESTIC_PORT:-22}"
DOMESTIC_DIR="${DOMESTIC_DIR:-/root/data}"
DOMESTIC_BASE_INDEX="${DOMESTIC_BASE_INDEX:-${DOMESTIC_DIR}/pan_index.json}"
DOMESTIC_TG_INDEX="${DOMESTIC_TG_INDEX:-${DOMESTIC_DIR}/pan_index_tg.json}"
DOMESTIC_MERGED_INDEX="${DOMESTIC_MERGED_INDEX:-${DOMESTIC_DIR}/pan_index_merged.json}"
TG_INDEX_PATH="${TG_INDEX_PATH:-${PROJECT_ROOT}/data/pan_index_tg.json}"
MERGE_LIMIT="${MERGE_LIMIT:-100000}"
SSH_TARGET="${DOMESTIC_USER}@${DOMESTIC_HOST}"

if [[ ! -f "${TG_INDEX_PATH}" ]]; then
  echo "[sync-tg-index] TG 索引不存在: ${TG_INDEX_PATH}" >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

BASE_LOCAL="${TMP_DIR}/pan_index_base.json"
MERGED_LOCAL="${TMP_DIR}/pan_index_merged.json"

echo "[sync-tg-index] 拉取国内基础索引: ${DOMESTIC_BASE_INDEX}"
if ! scp -P "${DOMESTIC_PORT}" -q "${SSH_TARGET}:${DOMESTIC_BASE_INDEX}" "${BASE_LOCAL}"; then
  echo '{"updated_at":"","items":[]}' > "${BASE_LOCAL}"
fi

echo "[sync-tg-index] 本地合并索引"
node "${PROJECT_ROOT}/scripts/merge-pan-index.js" \
  --base "${BASE_LOCAL}" \
  --tg "${TG_INDEX_PATH}" \
  --out "${MERGED_LOCAL}" \
  --limit "${MERGE_LIMIT}"

echo "[sync-tg-index] 上传 TG 索引到国内: ${DOMESTIC_TG_INDEX}"
scp -P "${DOMESTIC_PORT}" -q "${TG_INDEX_PATH}" "${SSH_TARGET}:${DOMESTIC_TG_INDEX}"

echo "[sync-tg-index] 上传合并索引到国内: ${DOMESTIC_MERGED_INDEX}"
scp -P "${DOMESTIC_PORT}" -q "${MERGED_LOCAL}" "${SSH_TARGET}:${DOMESTIC_MERGED_INDEX}"

echo "[sync-tg-index] 完成"
