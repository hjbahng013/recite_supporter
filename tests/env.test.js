import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectEnv, externalOpenUrl } from '../app/js/env.js';

const UA = {
  iosSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  iosKakao: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK/25.1.0 (INAPP)',
  ipadDesktopMode: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidKakao: 'Mozilla/5.0 (Linux; Android 14; SM-S918N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36;KAKAOTALK 2511000',
  androidInstagram: 'Mozilla/5.0 (Linux; Android 14; SM-S918N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 361.0.0.46.88 Android',
  androidNaver: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.10.3)',
  desktopChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};
const env = (userAgent, extra = {}) => detectEnv({ userAgent, standalone: false, ...extra });
const URL_ = 'https://someone.github.io/eph1/?a=1';

test('아이폰 사파리', () => {
  assert.deepEqual(env(UA.iosSafari), { platform: 'ios', installed: false, inApp: null });
});

test('아이폰 카카오톡 안 브라우저', () => {
  assert.deepEqual(env(UA.iosKakao), { platform: 'ios', installed: false, inApp: 'kakaotalk' });
});

test('데스크톱 모드의 아이패드는 터치 지점으로 구분한다', () => {
  assert.equal(env(UA.ipadDesktopMode, { maxTouchPoints: 5 }).platform, 'ios');
  assert.equal(env(UA.ipadDesktopMode, { maxTouchPoints: 0 }).platform, 'other');
});

test('안드로이드 크롬', () => {
  assert.deepEqual(env(UA.androidChrome), { platform: 'android', installed: false, inApp: null });
});

test('안드로이드 카카오톡 안 브라우저', () => {
  assert.deepEqual(env(UA.androidKakao), { platform: 'android', installed: false, inApp: 'kakaotalk' });
});

test('그 밖의 앱 안 브라우저', () => {
  assert.equal(env(UA.androidInstagram).inApp, 'other');
  assert.equal(env(UA.androidNaver).inApp, 'other');
});

test('데스크톱 크롬', () => {
  assert.deepEqual(env(UA.desktopChrome), { platform: 'other', installed: false, inApp: null });
});

test('홈 화면 앱으로 열면 설치된 것으로 본다', () => {
  assert.equal(detectEnv({ userAgent: UA.iosSafari, standalone: true }).installed, true);
});

test('userAgent가 없어도 오류가 나지 않는다', () => {
  assert.deepEqual(detectEnv({}), { platform: 'other', installed: false, inApp: null });
});

test('카카오톡에서는 바깥 브라우저를 여는 주소를 만든다', () => {
  const expected = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(URL_);
  assert.equal(externalOpenUrl(env(UA.iosKakao), URL_), expected);
  assert.equal(externalOpenUrl(env(UA.androidKakao), URL_), expected);
});

test('안드로이드의 그 밖의 앱 안 브라우저에서는 크롬을 여는 주소를 만든다', () => {
  assert.equal(
    externalOpenUrl(env(UA.androidInstagram), URL_),
    'intent://someone.github.io/eph1/?a=1#Intent;scheme=https;package=com.android.chrome;end',
  );
});

test('바깥 브라우저를 열 방법이 없으면 null이다', () => {
  assert.equal(externalOpenUrl(env(UA.iosSafari), URL_), null);
  assert.equal(externalOpenUrl(env(UA.androidChrome), URL_), null);
  assert.equal(externalOpenUrl({ platform: 'ios', installed: false, inApp: 'other' }, URL_), null);
});
