// 서비스 워커: 앱 파일을 폰에 저장해 인터넷 없이 열리게 한다.
//
// 업데이트는 파일 하나씩이 아니라 묶음 전체로 한다.
//   - 저장된 묶음이 있으면 항상 그 묶음만 쓴다. 그래서 새 파일과 옛 파일이 섞이지 않는다.
//   - 배포할 때 CACHE 이름이 바뀐다 (.github/workflows/pages.yml이 커밋 번호를 넣는다).
//     이름이 바뀌면 브라우저가 새 묶음 전체를 받고, 다 받은 뒤에 옛 묶음을 지운다.
//   - 새 묶음은 그다음 실행부터 적용된다.
//
// 파일을 추가하거나 지우면 PRECACHE 목록도 고친다 (tests/sw.test.js가 확인한다).

const CACHE = 'eph1-dev';

const PRECACHE = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './ephesians1.md',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './js/app.js',
  './js/dom.js',
  './js/env.js',
  './js/grade.js',
  './js/guard.js',
  './js/labels.js',
  './js/nav.js',
  './js/quiz.js',
  './js/record.js',
  './js/text.js',
  './js/views/home.js',
  './js/views/install.js',
  './js/views/read.js',
  './js/views/result.js',
  './js/views/run.js',
  './js/views/modes/blank.js',
  './js/views/modes/box.js',
  './js/views/modes/typing.js',
];

// 내 컴퓨터에서 미리 볼 때(localhost)는 고친 파일이 바로 보이도록 서버를 먼저 본다.
const DEV = self.location.hostname === 'localhost';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // cache: 'reload' — 브라우저가 따로 들고 있던 옛 파일이 아니라 서버의 파일을 받는다.
      // 하나라도 받지 못하면 설치가 취소되고 옛 묶음이 그대로 남는다.
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('eph1-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  const fromCache = () => caches.open(CACHE).then((cache) => cache.match(request, { ignoreSearch: true }));

  if (DEV) {
    event.respondWith(fetch(request).catch(async () => (await fromCache()) || Response.error()));
    return;
  }
  event.respondWith(fromCache().then((cached) => cached || fetch(request)));
});
