#!/bin/sh
# 지표 일정 올리기: sh scripts/publish-market.sh
# 일정(market-events.json)과 한국 기준금리 표(market-bok.json)만 검사해서 main에 올려요. 다른 파일은 절대 같이 올리지 않아요
# 커밋 제목이 "뉴스 "로 시작해서 버전 횟수에는 안 세요
set -e
cd "$(dirname "$0")/.."
files="scripts/market-events.json scripts/market-bok.json"
count=$(node scripts/check-market.mjs) || { echo "$count"; exit 1; }
echo "$count" | tail -n 1
# 아직 안 올린 다른 작업이 있으면 멈춰요. 푸시하면 같이 올라가니까
other=$(git log --format= --name-only origin/main..HEAD | grep -v -x -e scripts/market-events.json -e scripts/market-bok.json | grep . | sort -u) || true
if [ -n "$other" ]; then
  echo "안 올린 커밋에 일정이 아닌 파일이 있어서 멈췄어요. 그 커밋을 먼저 올려주세요"; echo "$other"; exit 1
fi
git reset -q
git add -- $files
made=""
if ! git diff --cached --quiet; then
  made=1
  git commit -q -m "뉴스 지표 일정 $(TZ=Asia/Seoul date +%F)" -m "$(echo "$count" | tail -n 1)"
elif [ "$(git rev-list --count origin/main..HEAD)" = 0 ]; then
  echo "바뀐 내용이 없어요"; exit 0
fi
for wait in 2 5 10 0; do
  if git pull -q --rebase --autostash origin main && git push -q origin HEAD:main; then
    echo "올렸어요: $(git rev-parse --short HEAD)"
    exit 0
  fi
  git rebase --abort 2>/dev/null || true
  sleep "$wait"
done
# 커밋만 남으면 뉴스 올리기가 막혀서, 고친 내용은 두고 커밋만 되돌려요
[ -z "$made" ] || git reset -q --soft HEAD~1
echo "올리지 못했어요"
exit 1
