// 시작점: 본문을 읽고, 화면을 바꾼다.
import { parseText, allChunks, pickVerses } from './text.js';
import { createStore } from './record.js';
import { detectEnv } from './env.js';
import { h, clear } from './dom.js';
import { createTapGuard } from './guard.js';
import { createNav } from './nav.js';
import * as home from './views/home.js';
import * as read from './views/read.js';
import * as run from './views/run.js';
import * as result from './views/result.js';
import * as install from './views/install.js';

const SCREENS = { home, read, run, result, install };
const SKIP_INSTALL_KEY = 'eph1.skipInstall';
// 암송에 쓰는 절의 범위. 본문 파일에는 장 전체가 있고, 이 범위의 절만 쓴다.
const VERSE_RANGE = { from: 17, to: 23 };
const root = document.getElementById('app');

// 저장소를 쓸 수 없는 브라우저에서도 앱이 열리게 한다.
function safeStorage(name) {
  try {
    const storage = window[name];
    storage.getItem('eph1.check');
    return storage;
  } catch {
    const memory = new Map();
    return {
      getItem: (k) => (memory.has(k) ? memory.get(k) : null),
      setItem: (k, v) => memory.set(k, String(v)),
      removeItem: (k) => memory.delete(k),
    };
  }
}

const session = safeStorage('sessionStorage');
let cleanup = null;

// 화면이 바뀐 직후의 누르기는 버린다 (두 번 누르기의 두 번째가 새 버튼에 닿지 않게).
const SCREEN_GUARD_MS = 300;
const taps = createTapGuard();
root.addEventListener('click', (event) => {
  if (taps.blocked()) {
    event.stopPropagation();
    event.preventDefault();
  }
}, true);

// 뒤로가기: 화면과 확인 창을 방문 기록에 맞춘다 (nav.js).
const nav = createNav(window.history);
window.addEventListener('popstate', (event) => nav.handlePop(event.state));
nav.start();

// base: 앱을 열자마자 보이는 화면. 방문 기록을 쌓지 않으므로 여기서 뒤로가기를 누르면 앱이 닫힌다.
function show(screen, params, base) {
  if (cleanup) cleanup();
  clear(root);
  root.dataset.screen = screen;
  cleanup = SCREENS[screen].render(root, ctx, params) || null;
  // 홈이 아닌 화면에서 뒤로가기를 누르면 홈으로 간다.
  nav.setScreen(base || screen === 'home' ? null : () => show('home', {}, false));
  taps.block(SCREEN_GUARD_MS);
  window.scrollTo(0, 0);
}

const ctx = {
  text: { title: '암송', verses: [] },
  chunks: [],
  store: createStore(safeStorage('localStorage'), `${VERSE_RANGE.from}-${VERSE_RANGE.to}`),
  env: detectEnv({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone: window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  }),
  installPrompt: null,
  blockTaps(ms) {
    taps.block(ms);
  },
  skipInstall() {
    try {
      session.setItem(SKIP_INSTALL_KEY, '1');
    } catch {
      // 저장하지 못해도 홈으로 가는 데는 지장이 없다.
    }
  },
  go(screen, params = {}) {
    show(screen, params, false);
  },
  // 확인 창을 열 때 쓴다. 뒤로가기를 누르면 onClose를 부른다. 돌려주는 함수로 창을 닫는다.
  openLayer(onClose) {
    return nav.open(onClose);
  },
};

// 안드로이드 크롬이 "설치할 수 있다"고 알려 주면 설치 버튼에 쓴다.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  ctx.installPrompt = event;
  window.dispatchEvent(new Event('eph1:installable'));
});
window.addEventListener('appinstalled', () => {
  ctx.installPrompt = null;
});

function showLoadError() {
  clear(root);
  root.append(
    h('section', { class: 'screen center' },
      h('h1', { class: 'title' }, '본문을 불러오지 못했습니다'),
      h('p', { class: 'muted' }, '인터넷에 연결한 뒤 다시 열어 주세요. 한 번 열린 뒤에는 인터넷 없이도 열립니다.'),
      h('button', { class: 'btn primary', type: 'button', onClick: start }, '다시 시도'),
    ),
  );
}

async function start() {
  try {
    const response = await fetch('./ephesians1.md');
    if (!response.ok) throw new Error(`본문 응답 ${response.status}`);
    const text = parseText(await response.text());
    ctx.text = { title: text.title, verses: pickVerses(text.verses, VERSE_RANGE.from, VERSE_RANGE.to) };
    ctx.chunks = allChunks(ctx.text.verses);
  } catch (error) {
    console.error(error);
    showLoadError();
    return;
  }
  document.title = ctx.text.title;
  const showInstall = !ctx.env.installed && ctx.env.platform !== 'other' && session.getItem(SKIP_INSTALL_KEY) !== '1';
  show(showInstall ? 'install' : 'home', {}, true);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => console.error(error));
  });
}

start();
