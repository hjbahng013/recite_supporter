import { h } from '../dom.js';
import { verseText } from '../text.js';
import { localDate } from '../labels.js';

export function render(root, ctx) {
  // 본문을 보면 중단된 도전은 모두 포기로 끝난다. 본문을 본 뒤 이어서 풀 수 없게 한다.
  ctx.store.giveUpAll(ctx.text.verses.length, localDate(new Date()));

  root.append(
    h('section', { class: 'screen read' },
      h('header', { class: 'bar' },
        h('button', { class: 'bar-btn', type: 'button', onClick: () => ctx.go('home') }, '‹ 홈'),
        h('span', { class: 'bar-title' }, '본문 읽기'),
        h('span', { class: 'bar-side' }),
      ),
      h('h1', { class: 'title small' }, ctx.text.title),
      h('ol', { class: 'scripture' },
        ctx.text.verses.map((verse) =>
          h('li', { class: 'scripture-verse' },
            h('span', { class: 'scripture-num' }, String(verse.number)),
            h('span', { class: 'verse-text' }, verseText(verse)),
          ),
        ),
      ),
      h('button', { class: 'btn', type: 'button', onClick: () => ctx.go('home') }, '홈으로'),
    ),
  );
}
