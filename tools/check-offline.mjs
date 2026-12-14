// 오프라인 실행과 업데이트 확인: 크롬을 화면 없이 띄워서 실제 서비스 워커를 돌린다.
//   1) 앱을 한 번 연다 → 파일이 폰에 저장된다
//   2) 서버의 파일 하나만 바꾼다 → 앱은 저장된 묶음을 그대로 쓴다 (버전이 섞이지 않는다)
//   3) 새 버전을 배포한다 → 다음다음 실행부터 새 묶음 전체가 적용된다
//   4) 서버를 끈다 → 앱이 열리고 도전이 시작된다
// 실행: node tools/check-offline.mjs   (크롬이 설치돼 있어야 한다)
// app/ 폴더는 건드리지 않는다. 임시 폴더에 복사해서 쓴다.

import { createServer } from 'node:http';
import { readFile, writeFile, appendFile, mkdtemp, rm, cp } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('../app/', import.meta.url));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 8799;
const DEBUG_PORT = 9339;
// 127.0.0.1로 연다. localhost에서는 서비스 워커가 개발용 동작(서버 먼저)을 하기 때문이다.
const URL_ = `http://127.0.0.1:${PORT}/`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.md': 'text/markdown; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const site = await mkdtemp(join(tmpdir(), 'eph1-site-'));
await cp(SOURCE, site, { recursive: true });
const swSource = await readFile(join(site, 'sw.js'), 'utf8');
const EXPECTED = [...swSource.match(/const PRECACHE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].length;
const OLD_CACHE = swSource.match(/const CACHE = '([^']+)';/)[1];
const NEW_CACHE = 'eph1-check2';

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = join(site, path.endsWith('/') ? `${path}index.html` : path);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const profile = await mkdtemp(join(tmpdir(), 'eph1-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });

let failed = false;
const results = [];
function check(name, ok, detail = '') {
  results.push(`${ok ? '통과' : '실패'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failed = true;
}

try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    target = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
  }
  if (!target) throw new Error('크롬에 연결하지 못했습니다');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const reply = await send('Runtime.evaluate', { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true });
    if (reply.result?.exceptionDetails) throw new Error(reply.result.exceptionDetails.exception?.description || 'evaluate 실패');
    return reply.result?.result?.value;
  };
  const reload = async () => { await send('Page.reload'); await sleep(1500); };
  const pageState = () => evaluate(`
    const app = document.querySelector('#app');
    return {
      screen: app ? app.dataset.screen : null,
      title: document.querySelector('.title')?.textContent,
      caches: await caches.keys(),
      marked: (await (await fetch('./js/labels.js')).text()).includes('MARK-CHANGED'),
    };
  `);

  await send('Page.enable');

  // 1) 온라인으로 한 번 연다.
  await send('Page.navigate', { url: URL_ });
  await sleep(1500);
  const online = await evaluate(`
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 8000))]);
    for (let i = 0; i < 40 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 100));
    const names = await caches.keys();
    const cached = names.length ? (await (await caches.open(names[0])).keys()).length : 0;
    return { active: reg && reg.active ? reg.active.state : null, names, cached, screen: document.querySelector('#app').dataset.screen, controlled: !!navigator.serviceWorker.controller };
  `);
  check('처음 열기: 서비스 워커가 켜지고 화면을 맡는다', online.active === 'activated' && online.controlled, JSON.stringify(online));
  check(`처음 열기: 파일 ${EXPECTED}개를 저장한다`, online.cached === EXPECTED, `저장 ${online.cached}개`);
  check('처음 열기: 홈 화면이 뜬다', online.screen === 'home');
  const firstTitle = (await pageState()).title;

  // 2) 서버의 파일 하나만 바뀐다 (새 버전 표시 없음) → 저장된 묶음을 그대로 써야 한다.
  await appendFile(join(site, 'js/labels.js'), '\n// MARK-CHANGED\n');
  await reload();
  await reload();
  const drift = await pageState();
  check('파일 하나만 바뀌어도 저장된 묶음을 그대로 쓴다 (버전이 섞이지 않는다)', drift.marked === false && drift.screen === 'home', JSON.stringify(drift));

  // 3) 새 버전 배포: sw.js의 버전 이름이 바뀌고 본문 제목도 바뀐다.
  await writeFile(join(site, 'sw.js'), swSource.replace(`const CACHE = '${OLD_CACHE}';`, `const CACHE = '${NEW_CACHE}';`));
  const text = await readFile(join(site, 'ephesians1.md'), 'utf8');
  await writeFile(join(site, 'ephesians1.md'), text.replace(/^# .*$/m, '# 새 제목 9장'));
  await reload();
  const sameLaunch = await pageState();
  check('새 버전 배포 직후 실행: 앱이 정상으로 열린다', sameLaunch.screen === 'home', JSON.stringify(sameLaunch));
  let names = [];
  for (let i = 0; i < 50; i++) {
    names = await evaluate('return caches.keys()');
    if (names.length === 1 && names[0] === NEW_CACHE) break;
    await sleep(200);
  }
  check('새 버전을 통째로 받고 옛 묶음을 지운다', names.length === 1 && names[0] === NEW_CACHE, names.join(', '));
  await reload();
  const updated = await pageState();
  check('다음 실행부터 새 버전 전체가 적용된다', updated.title === '새 제목 9장' && updated.marked === true && updated.screen === 'home', `${firstTitle} → ${updated.title}, 바뀐 파일 ${updated.marked}`);

  // 4) 서버를 끈다.
  await new Promise((r) => { server.closeAllConnections(); server.close(r); });
  const serverDown = await fetch(URL_).then(() => false).catch(() => true);
  check('서버가 꺼졌다', serverDown);

  await reload();
  const offline = await evaluate(`
    const app = document.querySelector('#app');
    const out = { screen: app ? app.dataset.screen : null, title: document.querySelector('.title')?.textContent, modes: document.querySelectorAll('.card-mode').length, styled: getComputedStyle(document.body).backgroundColor };
    const card = document.querySelector('.card-mode');
    if (card) { await new Promise((r) => setTimeout(r, 400)); card.click(); await new Promise((r) => setTimeout(r, 400)); }
    out.runScreen = app ? app.dataset.screen : null;
    out.choices = document.querySelectorAll('.choice').length;
    out.label = document.querySelector('.verse-label')?.textContent;
    out.icon = await fetch('./icons/icon-192.png').then((r) => r.ok).catch(() => false);
    return out;
  `);
  check('오프라인: 홈 화면과 본문 제목이 보인다', offline.screen === 'home' && offline.title === '새 제목 9장', JSON.stringify(offline));
  check('오프라인: 모드 3개가 보이고 스타일이 적용된다', offline.modes === 3 && offline.styled === 'rgb(245, 239, 227)', `${offline.modes}개, ${offline.styled}`);
  check('오프라인: 도전이 시작된다', offline.runScreen === 'run' && offline.choices >= 2, `${offline.label}, 보기 ${offline.choices}개`);
  check('오프라인: 아이콘도 저장돼 있다', offline.icon === true);

  ws.close();
} catch (error) {
  check('확인 도중 오류', false, error.message);
} finally {
  chrome.kill();
  if (server.listening) server.close();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
  await rm(site, { recursive: true, force: true }).catch(() => {});
}

console.log(results.join('\n'));
process.exit(failed ? 1 : 0);
