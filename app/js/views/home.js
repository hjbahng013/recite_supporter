import { h, clear } from '../dom.js';
import { MODES } from '../record.js';
import { MODE_INFO, recordLine, rangeLine } from '../labels.js';

export function render(root, ctx) {
  const total = ctx.text.verses.length;

  const screen = h('section', { class: 'screen home' },
    h('header', { class: 'masthead' },
      h('p', { class: 'eyebrow' }, '말씀 암송'),
      h('h1', { class: 'title' }, ctx.text.title),
      total > 0 && h('p', { class: 'muted' }, rangeLine(ctx.text.verses)),
    ),
  );

  if (total === 0) {
    screen.append(
      h('div', { class: 'notice' },
        h('strong', null, '본문 파일이 비어 있습니다'),
        h('p', null, '본문 파일에 절을 넣은 뒤 다시 열어 주세요.'),
      ),
    );
    root.append(screen);
    return;
  }

  // 본문을 보면 중단된 도전이 모두 포기로 끝난다. 실수로 누르지 않게 먼저 묻는다.
  const dialogHost = h('div');
  function openRead() {
    const saved = MODES.map((mode) => ctx.store.getRun(mode, total)).filter(Boolean);
    if (saved.length === 0) return ctx.go('read');
    if (dialogHost.firstChild) return;
    // 뒤로가기를 누르면 창만 닫힌다.
    const close = ctx.openLayer(() => clear(dialogHost));
    dialogHost.append(
      h('div', { class: 'overlay', onClick: (e) => e.target === e.currentTarget && close() },
        h('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'read-title' },
          h('h2', { id: 'read-title', class: 'dialog-title' }, '본문을 보면 진행 중인 도전이 끝납니다'),
          h('ul', { class: 'dialog-list' },
            saved.map((run) => h('li', null, `${MODE_INFO[run.mode].name} · ${run.index}절 통과`))),
          h('p', { class: 'muted' }, '위 도전은 포기로 처리합니다. 통과한 절은 기록으로 남습니다.'),
          h('div', { class: 'dialog-actions' },
            h('button', { class: 'btn', type: 'button', onClick: close }, '돌아가기'),
            h('button', { class: 'btn danger', type: 'button', onClick: () => ctx.go('read') }, '본문 보기'),
          ),
        ),
      ),
    );
  }

  screen.append(
    h('button', { class: 'card card-read', type: 'button', onClick: openRead },
      h('span', { class: 'card-body' },
        h('span', { class: 'card-name' }, '본문 읽기'),
        h('span', { class: 'card-hint' }, '도전하기 전에 전체를 읽어 봅니다'),
      ),
      h('span', { class: 'card-arrow', 'aria-hidden': 'true' }, '›'),
    ),
  );

  const list = h('ol', { class: 'modes' });
  MODES.forEach((mode, i) => {
    const best = ctx.store.getBest(mode);
    const saved = ctx.store.getRun(mode, total);
    const done = best && best.passed >= total;

    list.append(
      h('li', null,
        h('button', { class: 'card card-mode', type: 'button', onClick: () => ctx.go('run', { mode }) },
          h('span', { class: 'card-step', 'aria-hidden': 'true' }, String(i + 1)),
          h('span', { class: 'card-body' },
            h('span', { class: 'card-name' }, MODE_INFO[mode].name, done && h('span', { class: 'tag tag-done' }, '완주')),
            h('span', { class: 'card-hint' }, MODE_INFO[mode].hint),
            h('span', { class: best ? 'card-record' : 'card-record empty' }, best ? `최고 ${recordLine(best)}` : '기록 없음'),
            saved && h('span', { class: 'tag tag-resume' }, `이어하기 · ${saved.index + 1}번째 절부터`),
          ),
          h('span', { class: 'card-arrow', 'aria-hidden': 'true' }, '›'),
        ),
      ),
    );
  });
  screen.append(h('h2', { class: 'section-label' }, '도전'), list);

  screen.append(
    h('footer', { class: 'foot' },
      ctx.env.installed
        ? h('p', { class: 'muted small' }, '기록은 이 폰에만 저장됩니다. 앱을 삭제하면 기록도 사라집니다.')
        : h('button', { class: 'link', type: 'button', onClick: () => ctx.go('install', { fromHome: true }) }, '설치 방법'),
    ),
  );
  screen.append(dialogHost);
  root.append(screen);
}
