// 설치 안내: 받는 사람이 링크만 받고도 홈 화면에 추가할 수 있게 돕는다.
import { h } from '../dom.js';
import { externalOpenUrl } from '../env.js';

// 아이폰의 공유 버튼 모양 (고정된 그림이라 HTML로 넣어도 안전하다).
const SHARE_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

function icon(svg) {
  const span = h('span', { class: 'inline-icon' });
  span.innerHTML = svg;
  return span;
}

function steps(items) {
  return h('ol', { class: 'steps' }, items.map((item) => h('li', null, item)));
}

export function render(root, ctx, { fromHome = false } = {}) {
  const { platform, inApp } = ctx.env;
  const pageUrl = location.href.split('#')[0];
  const browserTo = platform === 'ios' ? '사파리로' : '크롬으로';
  const browserName = platform === 'ios' ? '사파리' : '크롬';
  let justInstalled = false;
  const body = h('div', { class: 'install-body' });

  function goHome() {
    ctx.skipInstall();
    ctx.go('home');
  }

  function drawBody() {
    body.replaceChildren();

    if (inApp) {
      const external = externalOpenUrl(ctx.env, pageUrl);
      const copied = h('span', { class: 'muted', 'aria-live': 'polite' });
      body.append(
        h('div', { class: 'notice' },
          h('strong', null, '지금은 다른 앱 안에서 열려 있습니다'),
          h('p', null, `여기서는 설치할 수 없습니다. ${browserTo} 다시 열어 주세요.`),
        ),
        external && h('a', { class: 'btn primary', href: external }, `${browserTo} 열기`),
        h('p', { class: 'section-label' }, external ? '버튼이 듣지 않으면' : '여는 방법'),
        steps(
          platform === 'ios'
            ? ['화면의 ··· 또는 공유 버튼을 누릅니다.', '"Safari로 열기"를 누릅니다.']
            : ['화면 위나 아래의 메뉴(⋮ 또는 ≡)를 누릅니다.', '"다른 브라우저로 열기"를 누릅니다.'],
        ),
        h('div', { class: 'copy-row' },
          h('button', {
            class: 'btn',
            type: 'button',
            onClick: async () => {
              try {
                await navigator.clipboard.writeText(pageUrl);
                copied.textContent = `주소를 복사했습니다. ${browserName} 주소 칸에 붙여 넣으세요.`;
              } catch {
                copied.textContent = pageUrl;
              }
            },
          }, '주소 복사'),
          copied,
        ),
      );
      return;
    }

    if (platform === 'ios') {
      body.append(
        steps([
          h('span', null, '화면 아래의 공유 버튼 ', icon(SHARE_ICON), ' 을 누릅니다. 안 보이면 ··· 을 먼저 누릅니다.'),
          '목록을 아래로 내려 "홈 화면에 추가"를 누릅니다.',
          '오른쪽 위의 "추가"를 누릅니다.',
        ]),
      );
    } else if (platform === 'android') {
      if (justInstalled) {
        body.append(
          h('div', { class: 'notice' },
            h('strong', null, '설치했습니다'),
            h('p', null, '홈 화면의 아이콘으로 여세요.'),
          ),
        );
      } else if (ctx.installPrompt) {
        body.append(
          h('button', {
            class: 'btn primary',
            type: 'button',
            onClick: async () => {
              const prompt = ctx.installPrompt;
              ctx.installPrompt = null;
              prompt.prompt();
              const choice = await prompt.userChoice.catch(() => null);
              justInstalled = Boolean(choice && choice.outcome === 'accepted');
              drawBody();
            },
          }, '설치'),
          h('p', { class: 'muted' }, '버튼을 누르면 설치를 확인하는 창이 뜹니다.'),
        );
      } else {
        body.append(
          steps([
            '화면 위나 아래의 메뉴(⋮ 또는 ≡)를 누릅니다.',
            '"홈 화면에 추가" 또는 "앱 설치"를 누릅니다.',
            '"설치"를 누릅니다.',
          ]),
        );
      }
    } else {
      body.append(
        h('p', null, '폰에서 아래 주소를 열어 주세요.'),
        h('p', { class: 'address' }, pageUrl),
      );
    }

    body.append(
      h('ul', { class: 'install-notes' },
        h('li', null, '추가한 뒤, 인터넷이 연결된 상태에서 홈 화면의 아이콘으로 한 번 여세요. 그 뒤로는 인터넷 없이 열립니다.'),
        h('li', null, '기록은 홈 화면의 앱에 저장됩니다. 항상 그 아이콘으로 여세요.'),
        h('li', null, '앱을 삭제하면 기록도 사라집니다.'),
      ),
    );
  }

  drawBody();
  window.addEventListener('eph1:installable', drawBody);

  root.append(
    h('section', { class: 'screen install' },
      h('header', { class: 'masthead' },
        h('p', { class: 'eyebrow' }, '설치 방법'),
        h('h1', { class: 'title' }, '홈 화면에 추가하세요'),
        h('p', { class: 'muted' }, '한 번 추가하면 인터넷 없이 앱처럼 쓸 수 있습니다.'),
      ),
      body,
      h('button', { class: fromHome ? 'btn' : 'link', type: 'button', onClick: goHome },
        fromHome ? '홈으로' : '설치하지 않고 계속'),
    ),
  );

  return () => window.removeEventListener('eph1:installable', drawBody);
}
