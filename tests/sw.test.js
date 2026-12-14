import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = fileURLToPath(new URL('../app/', import.meta.url));

// app/ 아래의 모든 파일 (숨김 파일 제외).
function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    const full = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [relative(APP, full).split('\\').join('/')];
  });
}

function precacheList() {
  const source = readFileSync(join(APP, 'sw.js'), 'utf8');
  const block = source.match(/const PRECACHE = \[([\s\S]*?)\];/);
  assert.ok(block, 'sw.js에 PRECACHE 배열이 있어야 한다');
  return [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

test('서비스 워커는 app 폴더의 모든 파일을 저장 목록에 넣는다', () => {
  const files = listFiles(APP).filter((f) => f !== 'sw.js').map((f) => `./${f}`).sort();
  const listed = precacheList().filter((p) => p !== './').sort();
  assert.deepEqual(listed, files);
});

test('저장 목록에 시작 주소(./)가 있고 모두 상대 경로다', () => {
  const listed = precacheList();
  assert.ok(listed.includes('./'));
  assert.ok(listed.every((p) => p.startsWith('./')));
});

test('설치 정보의 아이콘 파일이 실제로 있다', () => {
  const manifest = JSON.parse(readFileSync(join(APP, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    assert.ok(statSync(join(APP, icon.src)).size > 0, icon.src);
  }
  assert.ok(statSync(join(APP, 'icons/apple-touch-icon.png')).size > 0);
});

test('index.html이 가리키는 파일이 실제로 있다', () => {
  const html = readFileSync(join(APP, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 4);
  for (const ref of refs) {
    assert.ok(statSync(join(APP, ref)).isFile(), ref);
  }
});

test('app 폴더 전체가 1MB 미만이다', () => {
  const bytes = listFiles(APP).reduce((sum, f) => sum + statSync(join(APP, f)).size, 0);
  assert.ok(bytes < 1024 * 1024, `${bytes}바이트`);
});

test('배포 설정이 서비스 워커의 버전 이름을 커밋 번호로 바꾼다', () => {
  const sw = readFileSync(join(APP, 'sw.js'), 'utf8');
  assert.equal(sw.split("const CACHE = 'eph1-dev';").length, 2, "sw.js에 const CACHE = 'eph1-dev'; 가 한 번 있어야 한다");
  const workflow = readFileSync(join(APP, '../.github/workflows/pages.yml'), 'utf8');
  assert.match(workflow, /sed -i "s\/eph1-dev\/eph1-\$\{GITHUB_SHA::8\}\/" app\/sw\.js/);
  assert.match(workflow, /grep -q "eph1-\$\{GITHUB_SHA::8\}" app\/sw\.js/);
});
