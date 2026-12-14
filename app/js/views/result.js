import { h } from '../dom.js';
import { MAX_VERSE_MISTAKES } from '../record.js';
import { MODE_INFO, formatTime, recordLine } from '../labels.js';

const TITLES = { finished: '끝까지 외웠습니다', gaveup: '도전을 마쳤습니다', failed: '도전 실패' };

export function render(root, ctx, { mode, record, isBest, reason, previous, failedAt }) {
  const best = ctx.store.getBest(mode);

  root.append(
    h('section', { class: 'screen result' },
      h('p', { class: 'eyebrow' }, MODE_INFO[mode].name),
      h('h1', { class: 'title' }, TITLES[reason] || TITLES.gaveup),
      reason === 'failed' && h('p', { class: 'fail-note' }, `${failedAt}에서 ${MAX_VERSE_MISTAKES}번 틀렸습니다.`),
      isBest && h('p', { class: 'tag tag-best' }, previous ? '최고기록을 넘었습니다' : '첫 기록입니다'),
      h('p', { class: 'score' },
        h('span', { class: 'score-num' }, String(record.passed)),
        h('span', { class: 'score-of' }, ` / ${record.total}절`),
      ),
      h('dl', { class: 'stats' },
        h('div', null, h('dt', null, '실수'), h('dd', null, `${record.mistakes}번`)),
        h('div', null, h('dt', null, '시간'), h('dd', null, formatTime(record.timeMs))),
      ),
      record.passed === 0
        ? h('p', { class: 'muted' }, '통과한 절이 없어 기록을 남기지 않았습니다.')
        : !isBest && best && h('p', { class: 'muted' }, `최고기록 ${recordLine(best)}`),
      h('div', { class: 'actions' },
        h('button', { class: 'btn primary', type: 'button', onClick: () => ctx.go('run', { mode }) }, '다시 도전'),
        h('button', { class: 'btn', type: 'button', onClick: () => ctx.go('home') }, '홈으로'),
      ),
    ),
  );
}
