// 뒤로가기: 화면과 확인 창을 브라우저의 방문 기록과 맞춘다.
//
// 홈은 맨 처음 기록(깊이 0)이다. 홈이 아닌 화면은 기록 하나(깊이 1),
// 그 위에 뜬 확인 창은 기록 하나를 더 쌓는다. 기록마다 자기 깊이를 적어 둔다.
// 뒤로가기 신호(popstate)가 오면 도착한 기록의 깊이까지만 남기고 위의 것을 닫는다.
// 앱이 스스로 기록을 되돌릴 때는 먼저 안쪽 상태를 줄여 두므로, 그때 오는 신호에는 할 일이 없다.

const KEY = 'eph1Depth';

function depthOf(state) {
  const depth = state && typeof state === 'object' ? state[KEY] : 0;
  return Number.isInteger(depth) && depth > 0 ? depth : 0;
}

export function createNav(history) {
  let layers = []; // 아래부터: [화면, 확인 창...]. 각 항목은 { onBack }.

  function push(layer) {
    layers.push(layer);
    history.pushState({ [KEY]: layers.length }, '');
  }

  return {
    depth() {
      return layers.length;
    },

    // 앱을 시작할 때 부른다. 안쪽 기록에서 다시 시작했으면(새로 고침, 앱 복원) 맨 처음 기록으로 돌아간다.
    start() {
      const depth = depthOf(history.state);
      if (depth > 0) history.go(-depth);
    },

    // 화면을 바꿀 때 부른다. onBack이 없으면 홈이다.
    // 열려 있던 확인 창은 화면과 함께 사라지므로 닫기 처리를 부르지 않는다.
    setScreen(onBack) {
      const before = layers.length;
      if (!onBack) {
        layers = [];
        if (before > 0) history.go(-before);
        return;
      }
      const layer = { onBack };
      if (before === 0) {
        push(layer);
        return;
      }
      layers = [layer];
      if (before > 1) history.go(1 - before);
    },

    // 확인 창을 열 때 부른다. 돌려주는 함수는 버튼으로 창을 닫을 때 쓴다.
    open(onClose) {
      const layer = { onBack: onClose };
      push(layer);
      return () => {
        const at = layers.indexOf(layer);
        if (at === -1) return;
        const removed = layers.splice(at);
        history.go(-removed.length);
        removed.reverse().forEach((item) => item.onBack());
      };
    },

    // popstate 신호를 받으면 부른다.
    handlePop(state) {
      const depth = depthOf(state);
      if (depth > layers.length) {
        // 이미 닫은 기록으로 앞으로 갔다. 되살릴 화면이 없으니 제자리로 돌려보낸다.
        history.go(layers.length - depth);
        return;
      }
      const removed = layers.splice(depth);
      removed.reverse().forEach((item) => item.onBack());
    },
  };
}
