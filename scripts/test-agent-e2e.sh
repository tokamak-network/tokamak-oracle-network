#!/usr/bin/env bash
# =============================================================================
# test-agent-e2e.sh — 에이전트 E2E 검증 스크립트
#
# 오라클 요청(quorum=1, 즉시 실행)을 생성하고,
# 에이전트가 판단 결과를 온체인에 제출하는지 확인합니다.
# 10회 반복하여 성공/실패 통계를 출력합니다.
#
# 응답 형식: YES_NO (enum 0), UP_DOWN (enum 1) — 컨트랙트가 형식 불일치 시 revert
# =============================================================================
set -euo pipefail

# ── 설정 ──────────────────────────────────────────────────────────────────────
RPC_URL="${RPC_URL:-http://localhost:8545}"
ORM="${ORACLE_REQUEST_MANAGER:-0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9}"
REQUESTER_PK="${REQUESTER_PK:-0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6}"

ITERATIONS="${1:-10}"
QUORUM=1
DISPUTE_WINDOW=60
DEADLINE_OFFSET=300
START_OFFSET=4
POLL_INTERVAL=3
MAX_WAIT=120

# ── 색상 ──────────────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
DIM='\033[2m'
NC='\033[0m'

# ── 카운터 ────────────────────────────────────────────────────────────────────
PASS=0
FAIL=0
declare -a RESULTS=()
declare -a DURATIONS=()
declare -a DECODED_RESULTS=()

# ── 테스트 케이스 ──────────────────────────────────────────────────────────────
# (format_name, format_enum, prompt, expected_pattern)
declare -a TEST_FORMATS=()
declare -a TEST_ENUMS=()
declare -a TEST_PROMPTS=()
declare -a TEST_PATTERNS=()

# YES_NO tests (rounds 1-5)
TEST_FORMATS+=("YES_NO"); TEST_ENUMS+=(0)
TEST_PROMPTS+=("Is 2 greater than 1?")
TEST_PATTERNS+=("^YES$")

TEST_FORMATS+=("YES_NO"); TEST_ENUMS+=(0)
TEST_PROMPTS+=("Is 0 greater than 100?")
TEST_PATTERNS+=("^NO$")

TEST_FORMATS+=("YES_NO"); TEST_ENUMS+=(0)
TEST_PROMPTS+=("Is the Earth a planet?")
TEST_PATTERNS+=("^YES$")

TEST_FORMATS+=("YES_NO"); TEST_ENUMS+=(0)
TEST_PROMPTS+=("Is the sun cold?")
TEST_PATTERNS+=("^NO$")

TEST_FORMATS+=("YES_NO"); TEST_ENUMS+=(0)
TEST_PROMPTS+=("Is water wet?")
TEST_PATTERNS+=("^YES$")

# UP_DOWN tests (rounds 6-10)
TEST_FORMATS+=("UP_DOWN"); TEST_ENUMS+=(1)
TEST_PROMPTS+=("If demand increases and supply stays the same, which direction does the price move?")
TEST_PATTERNS+=("^UP$")

TEST_FORMATS+=("UP_DOWN"); TEST_ENUMS+=(1)
TEST_PROMPTS+=("If a company reports massive losses, which direction does its stock price move?")
TEST_PATTERNS+=("^DOWN$")

TEST_FORMATS+=("UP_DOWN"); TEST_ENUMS+=(1)
TEST_PROMPTS+=("If interest rates are cut, which direction do asset prices generally move?")
TEST_PATTERNS+=("^UP$")

TEST_FORMATS+=("UP_DOWN"); TEST_ENUMS+=(1)
TEST_PROMPTS+=("If a currency has hyperinflation, which direction does its purchasing power move?")
TEST_PATTERNS+=("^DOWN$")

TEST_FORMATS+=("UP_DOWN"); TEST_ENUMS+=(1)
TEST_PROMPTS+=("If a tech company announces a breakthrough product, which direction does its stock move?")
TEST_PATTERNS+=("^UP$")

# ── 함수 ──────────────────────────────────────────────────────────────────────

get_block_ts() {
  cast block -f timestamp --rpc-url "$RPC_URL" 2>/dev/null
}

# OracleRequest struct now has responseFormat between disputeWindow and status:
# word 0: tuple offset
# word 1-9: requestId, requester, queryHash, queryURIOffset, quorum, createdAt, startTime, deadline, disputeWindow
# word 10: responseFormat  ← NEW
# word 11: status          ← SHIFTED
get_request_status() {
  local rid=$1
  local raw
  raw=$(cast call "$ORM" "getRequest(uint256)" "$rid" --rpc-url "$RPC_URL" 2>/dev/null) || return 1
  # status is now at word 11: position 2 + 11*64 = 706, length 64
  local status_hex="${raw:706:64}"
  printf "%d" "0x${status_hex}" 2>/dev/null || echo "-1"
}

get_submitted_result() {
  local rid=$1
  cast call "$ORM" "getSubmittedResult(uint256)(bytes32,bytes,uint256,uint256)" \
    "$rid" --rpc-url "$RPC_URL" 2>/dev/null
}

decode_result_string() {
  local rid=$1
  local raw
  raw=$(get_submitted_result "$rid" 2>/dev/null) || return 1
  local hex_line
  hex_line=$(echo "$raw" | sed -n '2p')
  if [ -z "$hex_line" ] || [ "$hex_line" = "0x" ]; then
    echo "(empty)"
    return
  fi
  local clean="${hex_line#0x}"
  local str_offset=$((16#${clean:0:64} * 2))
  local str_section="${clean:$str_offset}"
  local str_len=$((16#${str_section:0:64}))
  local str_hex="${str_section:64:$((str_len * 2))}"
  echo "$str_hex" | xxd -r -p 2>/dev/null || echo "(decode error)"
}

# ── 메인 루프 ─────────────────────────────────────────────────────────────────
TOTAL=${#TEST_FORMATS[@]}
if [ "$ITERATIONS" -lt "$TOTAL" ]; then
  TOTAL=$ITERATIONS
fi

echo -e "${BOLD}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}║   Tokamak Oracle Agent E2E Test  (${TOTAL} iterations)             ║${NC}"
echo -e "${BOLD}║   Response Format: YES_NO / UP_DOWN (contract-enforced)     ║${NC}"
echo -e "${BOLD}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  RPC       : ${CYAN}${RPC_URL}${NC}"
echo -e "  Contract  : ${CYAN}${ORM}${NC}"
echo -e "  Quorum    : ${CYAN}${QUORUM}${NC}"
echo -e "  Max Wait  : ${CYAN}${MAX_WAIT}s${NC}"
echo ""

for i in $(seq 0 $((TOTAL - 1))); do
  ROUND=$((i + 1))
  FMT="${TEST_FORMATS[$i]}"
  FMT_ENUM="${TEST_ENUMS[$i]}"
  PROMPT="${TEST_PROMPTS[$i]}"
  PATTERN="${TEST_PATTERNS[$i]}"

  echo -e "${BOLD}────────────────────────────────────────────────────────────────${NC}"
  echo -e "${BOLD}  Round ${ROUND}/${TOTAL}  ${DIM}[${FMT}]${NC}"
  echo -e "${BOLD}────────────────────────────────────────────────────────────────${NC}"

  # 1) Build JSON query
  QUERY_JSON=$(python3 -c "
import json
print(json.dumps({'prompt': '''${PROMPT}''', 'responseFormat': '${FMT}'}, ensure_ascii=False))
")
  QUERY_HASH=$(cast keccak "$QUERY_JSON")
  NOW=$(get_block_ts)
  START=$((NOW + START_OFFSET))
  DEADLINE=$((NOW + DEADLINE_OFFSET))

  echo -e "  ${YELLOW}▶ Creating request...${NC}"
  echo -e "    Format    : ${CYAN}${FMT}${NC} (enum=${FMT_ENUM})"
  echo -e "    Prompt    : ${PROMPT}"
  echo -e "    Expected  : ${CYAN}/${PATTERN}/${NC}"

  # createRequest(string,bytes32,uint8,uint256,uint256,uint256,uint256)
  TX_OUTPUT=$(cast send "$ORM" \
    "createRequest(string,bytes32,uint8,uint256,uint256,uint256,uint256)" \
    "$QUERY_JSON" "$QUERY_HASH" "$FMT_ENUM" "$QUORUM" "$START" "$DEADLINE" "$DISPUTE_WINDOW" \
    --private-key "$REQUESTER_PK" --rpc-url "$RPC_URL" 2>&1)

  TX_STATUS=$(echo "$TX_OUTPUT" | grep "^status" | awk '{print $2}')
  if [ "$TX_STATUS" != "1" ]; then
    echo -e "  ${RED}✗ Transaction failed${NC}"
    echo "$TX_OUTPUT" | grep -i "error\|revert" | head -3
    FAIL=$((FAIL + 1))
    RESULTS+=("FAIL:tx_failed")
    DURATIONS+=(0)
    DECODED_RESULTS+=("-")
    continue
  fi

  REQUEST_ID=$(cast call "$ORM" "requestCount()(uint256)" --rpc-url "$RPC_URL" 2>/dev/null)
  REQUEST_ID=$((REQUEST_ID - 1))

  echo -e "  ${GREEN}✓ Request created${NC}  requestId=${CYAN}${REQUEST_ID}${NC}"

  # 2) 에이전트 제출 대기
  echo -e "  ${YELLOW}▶ Waiting for agent submission...${NC}"
  START_WAIT=$(date +%s)
  SUBMITTED=false

  while true; do
    ELAPSED=$(( $(date +%s) - START_WAIT ))
    if [ "$ELAPSED" -ge "$MAX_WAIT" ]; then
      break
    fi

    STATUS=$(get_request_status "$REQUEST_ID" 2>/dev/null || echo "-1")
    if [ "$STATUS" = "1" ] || [ "$STATUS" = "3" ]; then
      SUBMITTED=true
      break
    fi

    sleep "$POLL_INTERVAL"
  done

  ELAPSED=$(( $(date +%s) - START_WAIT ))
  DURATIONS+=("$ELAPSED")

  if [ "$SUBMITTED" = true ]; then
    RESULT_OUTPUT=$(get_submitted_result "$REQUEST_ID" 2>/dev/null)
    RESULT_HASH=$(echo "$RESULT_OUTPUT" | head -1)
    SUBMITTER_ID=$(echo "$RESULT_OUTPUT" | sed -n '3p')
    DECODED=$(decode_result_string "$REQUEST_ID")
    DECODED_RESULTS+=("$DECODED")

    echo -e "  ${GREEN}✓ Result submitted on-chain!${NC}  (${ELAPSED}s)"
    echo -e "    resultHash  : ${CYAN}${RESULT_HASH}${NC}"
    echo -e "    submitter   : agent-${CYAN}${SUBMITTER_ID}${NC}"
    echo -e "    decoded     : ${BOLD}\"${DECODED}\"${NC}"

    # 3) 형식 검증
    if echo "$DECODED" | grep -qE "$PATTERN"; then
      echo -e "    format check: ${GREEN}✓ matches /${PATTERN}/${NC}"
      PASS=$((PASS + 1))
      RESULTS+=("PASS")
    else
      echo -e "    format check: ${RED}✗ does NOT match /${PATTERN}/${NC}"
      FAIL=$((FAIL + 1))
      RESULTS+=("FAIL:format_mismatch")
    fi
  else
    FINAL_STATUS=$(get_request_status "$REQUEST_ID" 2>/dev/null || echo "unknown")
    echo -e "  ${RED}✗ Timeout (${MAX_WAIT}s)${NC}  status=${FINAL_STATUS}"
    FAIL=$((FAIL + 1))
    RESULTS+=("FAIL:timeout")
    DECODED_RESULTS+=("-")
  fi

  if [ "$ROUND" -lt "$TOTAL" ]; then
    sleep 2
  fi
done

# ── 최종 결과 ─────────────────────────────────────────────────────────────────
echo ""
echo -e "${BOLD}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}║                       Test Results                         ║${NC}"
echo -e "${BOLD}╠══════════════════════════════════════════════════════════════╣${NC}"

for i in $(seq 0 $((TOTAL - 1))); do
  ROUND=$((i + 1))
  R="${RESULTS[$i]}"
  D="${DURATIONS[$i]}"
  FMT="${TEST_FORMATS[$i]}"
  DEC="${DECODED_RESULTS[$i]}"
  if [ "$R" = "PASS" ]; then
    printf "║  Round %2d [%-7s]: ${GREEN}PASS${NC} (%ds) → \"%s\"\n" "$ROUND" "$FMT" "$D" "$DEC"
  else
    printf "║  Round %2d [%-7s]: ${RED}%-20s${NC} → \"%s\"\n" "$ROUND" "$FMT" "$R" "$DEC"
  fi
done

echo -e "${BOLD}╠══════════════════════════════════════════════════════════════╣${NC}"

TOTAL_COUNT=$((PASS + FAIL))
if [ "$FAIL" -eq 0 ]; then
  echo -e "║  ${GREEN}${BOLD}ALL PASSED${NC}  ${PASS}/${TOTAL_COUNT}"
else
  echo -e "║  ${PASS}/${TOTAL_COUNT} passed, ${RED}${FAIL} failed${NC}"
fi

if [ "$PASS" -gt 0 ]; then
  SUM=0
  for i in $(seq 0 $((TOTAL - 1))); do
    if [ "${RESULTS[$i]}" = "PASS" ]; then
      SUM=$((SUM + DURATIONS[$i]))
    fi
  done
  AVG=$((SUM / PASS))
  echo -e "║  Average submission time: ${CYAN}${AVG}s${NC}"
fi

echo -e "${BOLD}╚══════════════════════════════════════════════════════════════╝${NC}"

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
