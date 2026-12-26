#!/bin/sh
# 하루치 뉴스 올리기: sh scripts/publish-news.sh 2026-12-26
# news/날짜.json 하나만 검사해서 main에 올려요. 다른 파일은 절대 같이 올리지 않아요
set -e
cd "$(dirname "$0")/.."
day="$1"
file="news/$day.json"
case "$day" in [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]) ;; *) echo "날짜를 적어주세요 (예: 2026-12-26)"; exit 1 ;; esac
count=$(node scripts/check-news.mjs "$day") || exit 1
echo "$count"
git reset -q
git add -- "$file"
if ! git diff --cached --quiet; then
  git commit -q -m "뉴스 $day" -m "$count"
# 커밋은 했는데 지난번에 못 올린 게 있으면 이어서 올려요
elif [ "$(git rev-list --count origin/main..HEAD)" = 0 ]; then
  echo "바뀐 내용이 없어요"; exit 0
fi
# 그사이 앱이 올라갔으면 그 위에 다시 얹어요
for wait in 2 5 10 0; do
  if git pull -q --rebase --autostash origin main && git push -q origin HEAD:main; then
    echo "올렸어요: $(git rev-parse --short HEAD)"
    exit 0
  fi
  git rebase --abort 2>/dev/null || true
  sleep "$wait"
done
echo "올리지 못했어요"
exit 1
