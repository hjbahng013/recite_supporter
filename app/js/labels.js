// 화면에 쓰는 이름과 숫자 표기.

export const MODE_INFO = {
  blank: { name: '빈칸 채우기', hint: '보기에서 골라 빈칸을 채웁니다' },
  box: { name: '박스 나열하기', hint: '조각을 순서대로 누릅니다' },
  typing: { name: '전체 암송', hint: '절 전체를 직접 입력합니다' },
};

export function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}시간 ${minutes}분`;
  if (minutes > 0) return seconds > 0 ? `${minutes}분 ${seconds}초` : `${minutes}분`;
  return `${seconds}초`;
}

// "에베소서 1장 (개역개정)" + 3 → "에베소서 1:3"
export function verseLabel(title, number) {
  const m = String(title).match(/^(.+?)\s*(\d+)\s*장/);
  return m ? `${m[1].trim()} ${m[2]}:${number}` : `${number}절`;
}

// 홈 화면의 안내 한 줄. 쓰는 절의 수와 처음·끝 번호를 알려 준다.
export function rangeLine(verses) {
  const first = verses[0].number;
  const last = verses[verses.length - 1].number;
  const range = first === last ? `${first}절에` : `${first}절부터 ${last}절까지`;
  return `전체 ${verses.length}절 · ${range} 도전합니다`;
}

export function recordLine(record) {
  return `${record.passed}/${record.total}절 · 실수 ${record.mistakes} · ${formatTime(record.timeMs)}`;
}

export function localDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
