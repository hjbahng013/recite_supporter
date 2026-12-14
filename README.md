# 에베소서 1장 암송

에베소서 1장을 세 가지 방식(빈칸 채우기, 박스 나열하기, 전체 암송)으로 외우는 설치형 웹앱입니다.
폰의 홈 화면에 추가하면 인터넷 없이 열립니다. 기록은 각자의 폰에만 저장됩니다.

주소: https://hjbahng013.github.io/recite_supporter/

## 폴더

- `app/` — 앱 전체. 이 폴더만 배포합니다.
- `app/ephesians1.md` — 본문. ` / ` 로 조각을 나누고, 줄 하나가 화면 하나입니다. 규칙은 파일 맨 위에 있습니다.
- `tests/` — 자동 테스트.
- `tools/check-offline.mjs` — 오프라인 실행과 업데이트를 실제 크롬으로 확인합니다.
- `docs/` — 설계 문서, 구현 계획, 화면 캡처.

## 내 컴퓨터에서 보기

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory app
```

브라우저에서 `http://localhost:8765` 를 엽니다. `localhost` 에서는 고친 파일이 바로 보입니다.

## 확인

```bash
npm test
```

```bash
node tools/check-offline.mjs
```

## 본문이나 코드를 고친 뒤

`main` 에 올리면 GitHub Actions가 테스트를 돌리고 `app/` 을 GitHub Pages에 배포합니다.
이미 설치한 사람은 인터넷에 연결된 상태로 앱을 두 번 열면 새 내용이 적용됩니다.

`app/` 에 파일을 추가하거나 지우면 `app/sw.js` 의 `PRECACHE` 목록도 고칩니다. 빠뜨리면 `npm test` 가 알려 줍니다.
