// 어떤 기기와 브라우저에서 열렸는지 알아낸다. 설치 안내가 이 결과를 쓴다.

const IN_APP_MARKS = [/NAVER\(inapp/i, /Instagram/i, /FBAN/i, /FBAV/i, /\bLine\//i, /DaumApps/i];

export function detectEnv({ userAgent = '', standalone = false, maxTouchPoints = 0 } = {}) {
  const ua = String(userAgent);

  let platform = 'other';
  if (/Android/i.test(ua)) {
    platform = 'android';
  } else if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) {
    // 아이패드는 기본 설정에서 맥으로 자신을 소개한다. 터치 지점 수로 구분한다.
    platform = 'ios';
  }

  let inApp = null;
  if (/KAKAOTALK/i.test(ua)) {
    inApp = 'kakaotalk';
  } else if (IN_APP_MARKS.some((mark) => mark.test(ua))) {
    inApp = 'other';
  }

  return { platform, installed: Boolean(standalone), inApp };
}

// 앱 안 브라우저에서 바깥 브라우저(사파리·크롬)를 여는 주소. 방법이 없으면 null.
export function externalOpenUrl(env, url) {
  if (env.inApp === 'kakaotalk') {
    return 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url);
  }
  if (env.inApp === 'other' && env.platform === 'android') {
    return 'intent://' + String(url).replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end';
  }
  return null;
}
