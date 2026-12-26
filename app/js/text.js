// 본문 파일(ephesians1.md)을 읽어 절·줄·조각으로 나눈다.

const VERSE_HEADING = /^##\s*(\d+)/;
const TITLE_HEADING = /^#\s+(.+)$/;
const DEFAULT_TITLE = '암송';

export function parseText(md) {
  let title = DEFAULT_TITLE;
  let titleFound = false;
  const verses = [];
  let current = null;

  for (const rawLine of String(md).split(/\r?\n/)) {
    const line = rawLine.trim();
    const heading = line.match(VERSE_HEADING);
    if (heading) {
      current = { number: Number(heading[1]), lines: [] };
      verses.push(current);
      continue;
    }
    if (!current) {
      const t = line.match(TITLE_HEADING);
      if (t && !titleFound) {
        title = t[1].trim();
        titleFound = true;
      }
      continue;
    }
    const chunks = line
      .split('/')
      .map((c) => c.trim().replace(/\s+/g, ' '))
      .filter((c) => normalize(c) !== '');
    if (chunks.length > 0) current.lines.push(chunks);
  }

  return { title, verses: verses.filter((v) => v.lines.length > 0) };
}

// "같은 글자"의 기준: NFC로 합치고 글자와 숫자만 남긴다.
export function normalize(s) {
  return String(s).normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');
}

export function verseText(verse) {
  return verse.lines.map((line) => line.join(' ')).join(' ');
}

export function allChunks(verses) {
  return verses.flatMap((v) => v.lines.flat());
}

// 절 번호가 from 이상 to 이하인 절만 남긴다.
export function pickVerses(verses, from, to) {
  return verses.filter((v) => v.number >= from && v.number <= to);
}
