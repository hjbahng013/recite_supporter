# 에베소서 1장 암송 앱 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 에베소서 1장을 세 가지 게임 모드로 외우는 오프라인 설치형 웹앱을 `app/` 폴더에 만들고 GitHub Pages로 배포한다.

**Architecture:** 빌드 단계가 없는 정적 웹앱이다. 계산 로직은 `app/js/` 의 순수 함수 모듈에 두고 Node 내장 테스트로 검사한다. 화면 코드는 그 모듈을 불러 쓰고, 브라우저에서 직접 확인한다. 서비스 워커가 모든 파일을 폰에 저장해 오프라인으로 실행한다.

**Tech Stack:** HTML, CSS, JavaScript(ES 모듈). 외부 라이브러리 없음. 테스트는 `node --test` (Node 26). 배포는 GitHub Pages + GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-14-ephesians1-memorize-design.md`

## Global Constraints

- 외부 라이브러리, 외부 글꼴, 빌드 단계를 쓰지 않는다.
- `app/` 전체 용량은 1MB 미만이다.
- `app/` 안의 모든 경로는 상대 경로(`./`)로 쓴다. 배포 주소가 `https://<계정>.github.io/<저장소>/` 하위 경로이기 때문이다.
- 화면 문구는 모두 한국어다. 개발 용어("PWA", "캐시", "브라우저 저장소")를 쓰지 않는다. 문구는 STE-KO 규칙(짧은 문장, 한 문장에 한 뜻)을 따른다.
- 입력 칸의 글자 크기는 16px 이상이다. 아이폰이 화면을 자동 확대하지 않게 하기 위해서다.
- 모드 이름과 순서: `blank`(빈칸 채우기) → `box`(박스 나열하기) → `typing`(전체 암송).
- 저장 키: `eph1.best.<mode>`, `eph1.run.<mode>`.
- "같은 글자" 비교는 항상 `normalize()` 결과로 한다 (NFC, 글자와 숫자만 남김).
- 커밋은 Task 9에서 개인 계정을 확인한 뒤에 한다. 그 전에는 커밋하지 않는다. git 전역 사용자 설정이 없고, 이 컴퓨터의 GitHub 계정이 회사 계정이기 때문이다.

## Review Focus

1. 사람이 손으로 고친 본문 파일: `/` 앞뒤 공백 없음, 빈 조각(`a / / b`), CRLF 줄바꿈, `## 3절` 같은 제목 → 깨지지 않고 해석한다. (Task 1)
2. 폰 키보드 입력: 자모가 분리된 NFD 한글, 자동으로 붙는 마침표, 둥근 따옴표, 줄바꿈 → 글자가 맞으면 정답이다. (Task 2)
3. 반복되는 조각: 같은 줄이나 장 전체에 글자가 같은 조각이 여럿, 서로 다른 조각이 4개 미만 → 보기가 겹치지 않고, 무한 반복에 빠지지 않는다. (Task 3)
4. 저장소 이상: 깨진 JSON, 저장 실패(사생활 보호 모드), 본문이 줄어 저장된 도전의 절 순번이 범위를 벗어남 → 오류 없이 처음부터 시작한다. (Task 4)
5. 첫 실행 뒤 오프라인: 서비스 워커의 저장 목록에서 파일 하나가 빠지면 오프라인에서 화면이 깨진다 → 목록과 실제 파일이 일치한다. (Task 7)

## File Structure

```
package.json                  {"type":"module"}, test 스크립트
app/
  index.html                  뼈대, 화면이 그려질 #app
  style.css                   전체 스타일
  manifest.webmanifest        설치 정보
  sw.js                       서비스 워커
  ephesians1.md               본문 (최상위에서 옮김)
  icons/                      icon-192.png, icon-512.png, apple-touch-icon.png
  js/
    text.js                   본문 해석, normalize
    grade.js                  타이핑 채점
    quiz.js                   빈칸 뽑기, 보기 만들기, 박스 섞기
    record.js                 도전 상태, 기록 비교, 저장소
    env.js                    기기·설치 여부·메신저 브라우저 감지
    app.js                    시작점, 화면 전환, 시간 측정
    views/home.js read.js run.js result.js install.js
    views/modes/blank.js box.js typing.js
tests/
  text.test.js grade.test.js quiz.test.js record.test.js env.test.js sw.test.js
.claude/launch.json           미리보기 서버 설정
.github/workflows/pages.yml   배포 (Task 9)
```

---

### Task 1: 뼈대와 본문 해석

**Files:** Create `package.json`, `app/js/text.js`, `tests/text.test.js`. Move `ephesians1.md` → `app/ephesians1.md`.

**Produces:**
- `parseText(md: string) → { title: string, verses: Verse[] }`, `Verse = { number: number, lines: string[][] }`
- `normalize(s: string) → string` — NFC로 바꾼 뒤 `\p{L}\p{N}` 이 아닌 글자를 모두 지운다.
- `verseText(verse: Verse) → string` — 조각과 줄을 공백 하나로 이어 붙인다.
- `allChunks(verses: Verse[]) → string[]`

- [ ] **Step 1:** `package.json` 을 만든다: `{"private":true,"type":"module","scripts":{"test":"node --test tests/"}}`. `ephesians1.md` 를 `app/` 으로 옮긴다.
- [ ] **Step 2: 실패하는 테스트를 쓴다** (`tests/text.test.js`)

```js
const md = `# 제목\n\n- 규칙 ## 아님\n\n---\n\n## 1\n가 나 / 다, / 라\n마 / 바\n\n## 2\n\n## 3절\r\n사/아 /  / 자\r\n`;
const t = parseText(md);
assert.equal(t.title, '제목');
assert.deepEqual(t.verses.map(v => v.number), [1, 3]);          // 빈 절 2는 건너뜀
assert.deepEqual(t.verses[0].lines, [['가 나', '다,', '라'], ['마', '바']]);
assert.deepEqual(t.verses[1].lines, [['사', '아', '자']]);        // 공백 없는 /, 빈 조각, CRLF
assert.deepEqual(parseText('').verses, []);
assert.equal(parseText('## 1\n가').title, '암송');
assert.equal(normalize('그리스도 안에서,'), normalize('그리스도안에서'));
assert.equal(normalize('가'), '가');                    // NFD → NFC
assert.equal(verseText(t.verses[0]), '가 나 다, 라 마 바');
assert.deepEqual(allChunks(t.verses), ['가 나', '다,', '라', '마', '바', '사', '아', '자']);
```

- [ ] **Step 3:** `npm test` → FAIL (모듈 없음).
- [ ] **Step 4:** `app/js/text.js` 를 구현한다. 절 제목은 줄 시작의 `^##\s*(\d+)` 로 찾는다. 첫 절 제목 앞의 내용은 `# 제목` 만 읽고 버린다. 조각은 `/` 로 나누고 앞뒤 공백을 지운 뒤 빈 것을 버린다.
- [ ] **Step 5:** `npm test` → PASS.

### Task 2: 타이핑 채점

**Files:** Create `app/js/grade.js`, `tests/grade.test.js`.

**Consumes:** `normalize` (Task 1).

**Produces:**
- `sameText(a: string, b: string) → boolean` — `normalize` 결과가 같고 비어 있지 않다.
- `gradeTyping(input: string, answer: string) → { verdict: 'correct'|'spacing'|'wrong', words: { text: string, ok: boolean }[] }`
  - `words` 는 정답을 공백으로 나눈 어절 목록이다. `ok` 는 그 어절의 글자가 입력에 모두 맞게 들어 있는지다.

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```js
const A = '하나님의 뜻으로, 말미암아';
assert.equal(gradeTyping('하나님의 뜻으로, 말미암아', A).verdict, 'correct');
assert.equal(gradeTyping('하나님의 뜻으로 말미암아.', A).verdict, 'correct');   // 문장부호 무시
assert.equal(gradeTyping('하나님의뜻으로 말미암아', A).verdict, 'spacing');      // 띄어쓰기만 다름
assert.equal(gradeTyping('하나님의\n뜻으로  말미암아 ', A).verdict, 'correct');   // 줄바꿈·겹친 공백은 띄어쓰기 한 번으로 봄
assert.equal(gradeTyping('하나님의 뜻으로 말미암아', A).verdict, 'correct'); // NFD
const w = gradeTyping('하나님의 뜻대로 말미암아', A);
assert.equal(w.verdict, 'wrong');
assert.deepEqual(w.words.map(x => x.ok), [true, false, true]);
assert.equal(gradeTyping('', A).verdict, 'wrong');
assert.equal(gradeTyping('하나님의 뜻으로 말미암아 아멘', A).verdict, 'wrong');  // 글자가 더 많음
assert.equal(sameText('그리스도 안에서', '그리스도 안에서,'), true);
assert.equal(sameText('', ''), false);
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현한다. `spacing` 판정: 문장부호만 지우고 공백을 하나로 줄인 두 문자열이 다르면 `spacing` 이다. `words[].ok` 는 정규화한 입력과 정답의 최장 공통 부분열(LCS)로 계산한다. 어절의 모든 글자가 LCS에 들어 있으면 `ok` 다.
- [ ] **Step 4:** `npm test` → PASS.

### Task 3: 문제 만들기

**Files:** Create `app/js/quiz.js`, `tests/quiz.test.js`.

**Consumes:** `normalize`, `sameText`.

**Produces** (`rng: () => number`, 0 이상 1 미만):
- `shuffle<T>(items: T[], rng) → T[]` — 새 배열을 돌려준다.
- `pickBlanks(lineLength: number, rng) → number[]` — 오름차순 위치. 개수는 `min(3, max(1, round(lineLength / 3)))`.
- `buildChoices(answer: string, pool: string[], rng) → string[]` — 정답 1개 + 틀린 보기 최대 3개. `normalize` 기준으로 서로 다르다. 순서를 섞는다.
- `shuffleBoxes(line: string[], rng) → string[]` — 섞은 결과가 원래 순서와 (`normalize` 기준으로) 같으면 다시 섞는다. 최대 10번 시도한다.

- [ ] **Step 1: 실패하는 테스트를 쓴다** (난수는 시드가 있는 간단한 생성기로 고정하고, 시드 50개를 돌린다)

```js
// pickBlanks
for (const [n, k] of [[1,1],[2,1],[4,1],[5,2],[7,2],[8,3],[12,3]]) assert.equal(pickBlanks(n, rng).length, k);
// 위치는 오름차순, 중복 없음, 0 이상 n 미만

// buildChoices: 반복 조각
const pool = ['그리스도 안에서', '그리스도 안에서,', '그리스도안에서', '찬송하리로다', '찬송하리로다.', '하나님', '우리', '택하사'];
const c = buildChoices('그리스도 안에서', pool, rng);
assert.equal(c.length, 4);
assert.equal(new Set(c.map(normalize)).size, 4);                       // 보기끼리 겹치지 않음
assert.equal(c.filter(x => normalize(x) === normalize('그리스도 안에서')).length, 1); // 정답과 같은 글자는 하나뿐
assert.ok(c.includes('그리스도 안에서'));                              // 정답은 본문 글자 그대로
// 서로 다른 조각이 4개 미만
assert.equal(buildChoices('가', ['가', '가,', '나'], rng).length, 2);
assert.deepEqual(buildChoices('가', ['가'], rng), ['가']);

// shuffleBoxes
const line = ['가', '나', '다', '라'];
const s = shuffleBoxes(line, rng);
assert.deepEqual([...s].sort(), [...line].sort());
assert.notDeepEqual(s, line);
assert.deepEqual(shuffleBoxes(['가'], rng), ['가']);
assert.deepEqual(shuffleBoxes(['가', '가,'], rng).length, 2);           // 끝나야 한다 (무한 반복 없음)
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현한다.
- [ ] **Step 4:** `npm test` → PASS.

### Task 4: 도전 상태와 기록

**Files:** Create `app/js/record.js`, `tests/record.test.js`.

**Produces:**
- `MODES = ['blank', 'box', 'typing']`
- `Run = { mode, index: number, mistakes: number, elapsedMs: number }` — `index` 는 지금 푸는 절의 순번(0부터)이자 통과한 절 수다.
- `Record = { passed: number, total: number, mistakes: number, timeMs: number, date: string }`
- `newRun(mode) → Run`
- `toRecord(run: Run, total: number, date: string) → Record`
- `isBetter(a: Record, b: Record | null) → boolean` — 통과한 절이 많은 쪽 → 실수가 적은 쪽 → 시간이 짧은 쪽. 모두 같으면 `false`.
- `createStore(storage) → { getBest(mode), saveBestIfBetter(mode, record) → boolean, getRun(mode, total) → Run | null, saveRun(run), clearRun(mode) }`
  - `saveBestIfBetter` 는 `passed` 가 0이면 저장하지 않고 `false` 를 돌려준다.
  - `getRun` 은 저장된 값이 깨졌거나 `index >= total` 이면 `null` 을 돌려준다.
  - `storage` 가 예외를 던져도 모든 함수는 예외를 밖으로 내보내지 않는다.

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```js
const r = (passed, mistakes, timeMs) => ({ passed, total: 23, mistakes, timeMs, date: 'd' });
assert.equal(isBetter(r(5, 9, 9), r(4, 0, 0)), true);
assert.equal(isBetter(r(5, 1, 9), r(5, 2, 0)), true);
assert.equal(isBetter(r(5, 1, 8), r(5, 1, 9)), true);
assert.equal(isBetter(r(5, 1, 9), r(5, 1, 9)), false);
assert.equal(isBetter(r(1, 0, 0), null), true);

const store = createStore(fakeStorage());      // Map으로 만든 getItem/setItem/removeItem
assert.equal(store.getBest('blank'), null);
assert.equal(store.saveBestIfBetter('blank', r(0, 0, 0)), false);   // 0절은 저장 안 함
assert.equal(store.saveBestIfBetter('blank', r(3, 2, 100)), true);
assert.equal(store.saveBestIfBetter('blank', r(2, 0, 1)), false);
assert.deepEqual(store.getBest('blank'), r(3, 2, 100));
assert.equal(store.getBest('box'), null);                            // 모드별로 따로

store.saveRun({ mode: 'box', index: 4, mistakes: 1, elapsedMs: 5 });
assert.equal(store.getRun('box', 23).index, 4);
assert.equal(store.getRun('box', 4), null);                          // 본문이 줄어 범위를 벗어남
store.clearRun('box'); assert.equal(store.getRun('box', 23), null);

raw.set('eph1.best.typing', '{깨짐'); assert.equal(store.getBest('typing'), null);
const broken = createStore({ getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } });
assert.equal(broken.getBest('blank'), null);
assert.doesNotThrow(() => broken.saveRun(newRun('blank')));
assert.equal(broken.saveBestIfBetter('blank', r(1, 0, 0)), false);
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현한다.
- [ ] **Step 4:** `npm test` → PASS.

### Task 5: 환경 감지

**Files:** Create `app/js/env.js`, `tests/env.test.js`.

**Produces:**
- `detectEnv({ userAgent: string, standalone: boolean }) → { platform: 'ios'|'android'|'other', installed: boolean, inApp: 'kakaotalk'|'other'|null }`
  - 메신저·앱 안 브라우저 표지: `KAKAOTALK`, `NAVER(inapp`, `Instagram`, `FBAN`, `FBAV`, `Line/`.
- `externalOpenUrl(env, url: string) → string | null`
  - 카카오톡: `kakaotalk://web/openExternal?url=<encodeURIComponent(url)>`
  - 안드로이드의 그 밖의 앱 안 브라우저: `intent://<호스트+경로>#Intent;scheme=https;package=com.android.chrome;end`
  - 나머지: `null` (손으로 여는 방법만 안내한다).

- [ ] **Step 1: 실패하는 테스트를 쓴다** — 아이폰 사파리, 아이폰 카카오톡, 안드로이드 크롬, 안드로이드 카카오톡, 안드로이드 인스타그램, 데스크톱 크롬의 실제 형태 UA 문자열 6개로 `platform`, `inApp`, `externalOpenUrl` 결과를 확인한다. `standalone: true` 이면 `installed === true` 다.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현한다.
- [ ] **Step 4:** `npm test` → PASS.

### Task 6: 화면과 세 가지 모드

**Files:** Create `app/index.html`, `app/style.css`, `app/js/app.js`, `app/js/views/*.js`, `app/js/views/modes/*.js`, `.claude/launch.json`.

**Consumes:** Task 1~4의 모든 함수.

**Produces:** 각 화면 모듈은 `render(root: HTMLElement, ctx) → void` 를 내보낸다. `ctx = { text, store, go(screen, params) }`. 각 모드 모듈은 `mount(root, { verse, allChunks, onPass(), onMistake() }) → void` 를 내보낸다.

스펙 6장을 그대로 구현한다. 스펙이 정하지 않은 값:

- 오답 뒤 정답을 보여 주는 시간: 1.2초. 그 뒤 그 절의 첫 화면부터 새로 섞어서 다시 시작한다. 전체 암송은 예외다: 사용자가 "다시 입력"을 누를 때까지 본문을 보여 준다.
- 한 절을 통과하면 0.6초 동안 정답 표시를 보여 주고 다음 절로 간다. 전체 암송에서 `spacing` 이면 자동으로 넘어가지 않고 "다음 절" 버튼을 기다린다.
- 시간은 도전 화면이 보이는 동안 1초마다 `elapsedMs` 에 더한다. `visibilitychange` 로 숨겨지면 멈추고 `saveRun` 한다. 절 통과와 오답 때도 `saveRun` 한다.
- 포기 확인은 화면 안의 대화 상자로 묻는다. `window.confirm` 을 쓰지 않는다.
- 입력 칸: `<textarea>`, `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"`.
- 시각 디자인: 종이 느낌의 밝은 바탕, 본문은 명조 계열 시스템 글꼴(`ui-serif, "AppleMyungjo", "Noto Serif KR", serif`), 버튼과 숫자는 시스템 고딕(`system-ui`). 누르는 대상은 높이 48px 이상. `prefers-color-scheme: dark` 도 지원한다.

- [ ] **Step 1:** `.claude/launch.json` 에 `python3 -m http.server 8765 --directory app` 미리보기 서버를 넣는다.
- [ ] **Step 2:** `index.html`, `style.css`, `app.js`, 홈·본문 읽기 화면을 만든다. 미리보기(폰 크기)에서 홈에 모드 3개와 "기록 없음"이 보이고, 본문 읽기에 절 번호와 본문이 나오는지 확인한다.
- [ ] **Step 3:** 도전 공통 화면(진행 표시, 실수 수, 포기, 시간 측정, 저장)과 결과 화면을 만든다.
- [ ] **Step 4:** 빈칸 채우기를 만든다. 확인: 정답 → 다음 빈칸, 오답 → 실수 +1 뒤 그 절 처음부터.
- [ ] **Step 5:** 박스 나열하기를 만든다. 확인: 같은 글자 박스는 어느 것을 눌러도 정답.
- [ ] **Step 6:** 전체 암송을 만든다. 확인: 정답 / 띄어쓰기 알림(실수 그대로) / 오답 표시.
- [ ] **Step 7:** 미리보기에서 한 모드를 끝까지 완주한다. 결과 화면과 홈의 최고기록을 확인한다. 도중에 새로 고쳐도 같은 절에서 이어지는지 확인한다. 콘솔 오류가 없어야 한다.

### Task 7: 설치 안내와 오프라인 실행

**Files:** Create `app/manifest.webmanifest`, `app/sw.js`, `app/icons/*.png`, `app/js/views/install.js`, `tests/sw.test.js`. Modify `app/index.html`, `app/js/app.js`.

**Consumes:** `detectEnv`, `externalOpenUrl` (Task 5).

- 서비스 워커: `PRECACHE` 배열에 `app/` 의 모든 파일을 상대 경로로 적는다. 캐시 이름은 `eph1-v1`. 같은 출처의 GET 요청은 저장된 것을 먼저 돌려주고, 뒤에서 새로 받아 저장한다. 저장된 것이 없으면 네트워크로 받는다.
- `manifest.webmanifest`: `name` 은 "에베소서 1장 암송", `short_name` 은 "엡1 암송", `start_url` 과 `scope` 는 `./`, `display` 는 `standalone`.
- 아이콘: 192, 512, 180(apple-touch-icon) PNG. 외부 도구를 내려받지 않고 만든다. `sips -g pixelWidth` 로 크기를 확인한다.
- 설치 안내 화면 (스펙 8.3): 설치되지 않았고 이번 실행에서 "설치하지 않고 계속"을 누르지 않았으면 첫 화면이다. 앱 안 브라우저이면 "사파리(크롬)로 열기"를 먼저 보여 준다. 안드로이드는 `beforeinstallprompt` 가 오면 "설치" 버튼을 보여 준다. 홈의 "설치 방법"으로 다시 열 수 있다.

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`tests/sw.test.js`): `app/` 아래 모든 파일(단 `sw.js` 제외)의 상대 경로 집합이 `sw.js` 의 `PRECACHE` 에서 `./` 를 뺀 집합과 같다. `manifest.webmanifest` 의 아이콘 파일이 실제로 있다. `app/` 전체 크기가 1MB 미만이다.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현한다.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** 미리보기에서 확인한다: 한 번 연 뒤 서버를 끄고 새로 고쳐도 앱이 열리고 도전이 진행된다.

### Task 8: 통합 검증

- [ ] **Step 1:** `npm test` 전체 → PASS.
- [ ] **Step 2:** 미리보기(폰 크기 375×812)에서 세 모드를 각각 시작·오답·포기·완주한다. 화면을 캡처한다.
- [ ] **Step 3:** 서버를 끈 상태에서 새로 고쳐 오프라인 실행을 확인한다.
- [ ] **Step 4:** iOS 시뮬레이터의 사파리로 `http://localhost:8765` 를 연다. 설치 안내, 홈, 전체 암송의 한글 입력을 확인한다.
- [ ] **Step 5:** 독립된 검토자에게 `app/` 과 스펙을 주고 코드 검토를 받는다. 실제 문제를 고친다.

### Task 9: GitHub Pages 배포 (사용자 확인이 필요한 단계)

**Files:** Create `.github/workflows/pages.yml`, `.gitignore`, `share/안내문.txt`, `share/qr.png`.

- [ ] **Step 1:** 사용자에게 개인 계정 로그인을 요청한다. 사용자가 직접 실행한다: `gh auth login -h github.com`. 현재 상태: 회사 계정이 등록돼 있고 로그인은 만료됐다.
- [ ] **Step 2:** `gh api user --jq .login` 으로 로그인된 계정을 확인하고, 그 계정이 개인 계정인지 사용자에게 확인받는다. 저장소 이름(주소의 일부)과 공개 범위도 함께 확인받는다.
- [ ] **Step 3:** `git init`. 이 저장소에만 `user.name` 과 `user.email`(GitHub의 noreply 주소)을 설정한다. 전역 설정은 건드리지 않는다.
- [ ] **Step 4:** `pages.yml`: `main` 에 push 하면 `actions/upload-pages-artifact` 로 `app/` 을 올리고 `actions/deploy-pages` 로 배포한다.
- [ ] **Step 5:** 사용자가 승인하면 커밋하고, 저장소를 만들고, push 한다. 배포 주소가 200으로 응답하는지 확인한다.
- [ ] **Step 6:** 사용자가 자기 폰에서 설치와 오프라인 실행을 확인한다. 카카오톡 링크에서 바깥 브라우저 열기도 확인한다. (`kakaotalk://web/openExternal` 동작은 실제 폰에서만 확인할 수 있다.)
- [ ] **Step 7:** `share/` 에 전달 자료를 만든다: 링크, QR 그림, 설치 방법 세 줄.
