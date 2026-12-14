// 화면이 바뀐 직후의 누르기를 잠깐 막는다.
// 두 번 누르기의 두 번째가 새로 그려진 버튼에 닿는 것을 막기 위해서다.

export function createTapGuard(now = () => performance.now()) {
  let until = 0;
  return {
    block(ms) {
      until = Math.max(until, now() + ms);
    },
    blocked() {
      return now() < until;
    },
  };
}
