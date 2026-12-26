// 도전 상태와 최고기록. 저장소(localStorage)는 밖에서 넣어 준다.

export const MODES = ['blank', 'box', 'typing'];
export const MAX_VERSE_MISTAKES = 3; // 같은 절에서 이만큼 틀리면 도전이 실패로 끝난다.


const isCount = (n) => Number.isInteger(n) && n >= 0;
const isAmount = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;

export function newRun(mode) {
  return { mode, index: 0, mistakes: 0, verseMistakes: 0, elapsedMs: 0 };
}

// 실수를 하나 더한다. 이 절에서 틀릴 수 있는 횟수를 다 썼으면 true (도전 실패).
export function addMistake(run) {
  run.mistakes += 1;
  run.verseMistakes += 1;
  return run.verseMistakes >= MAX_VERSE_MISTAKES;
}

export function passVerse(run) {
  run.index += 1;
  run.verseMistakes = 0;
}

export function toRecord(run, total, date) {
  return { passed: run.index, total, mistakes: run.mistakes, timeMs: run.elapsedMs, date };
}

// 통과한 절이 많은 쪽 → 실수가 적은 쪽 → 시간이 짧은 쪽.
export function isBetter(a, b) {
  if (!b) return true;
  if (a.passed !== b.passed) return a.passed > b.passed;
  if (a.mistakes !== b.mistakes) return a.mistakes < b.mistakes;
  return a.timeMs < b.timeMs;
}

function validRecord(v) {
  return v && typeof v === 'object' && isCount(v.passed) && isCount(v.mistakes) && isAmount(v.timeMs);
}

function validRun(v, mode) {
  return v && typeof v === 'object' && v.mode === mode && isCount(v.index) && isCount(v.mistakes) && isAmount(v.elapsedMs);
}

// scope: 본문 범위의 이름. 범위가 다르면 절 수가 달라 기록을 견줄 수 없으므로 따로 저장한다.
// 빈 값이면 장 전체를 쓰던 때의 칸을 쓴다.
export function createStore(storage, scope = '') {
  const prefix = scope ? `eph1.${scope}` : 'eph1';
  const bestKey = (mode) => `${prefix}.best.${mode}`;
  const runKey = (mode) => `${prefix}.run.${mode}`;

  function read(key) {
    try {
      const raw = storage.getItem(key);
      return raw === null || raw === undefined ? null : JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function write(key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function getBest(mode) {
    const v = read(bestKey(mode));
    return validRecord(v) ? v : null;
  }

  function saveBestIfBetter(mode, record) {
    if (record.passed <= 0 || !isBetter(record, getBest(mode))) return false;
    return write(bestKey(mode), record);
  }

  function getRun(mode, total) {
    const v = read(runKey(mode));
    if (!validRun(v, mode) || v.index >= total) return null;
    return {
      mode: v.mode,
      index: v.index,
      mistakes: v.mistakes,
      // 예전 형식에는 이 값이 없다.
      verseMistakes: isCount(v.verseMistakes) ? v.verseMistakes : 0,
      elapsedMs: v.elapsedMs,
    };
  }

  function clearRun(mode) {
    try {
      storage.removeItem(runKey(mode));
    } catch {
      // 지우지 못해도 다음 getRun이 범위를 다시 확인한다.
    }
  }

  return {
    getBest,
    saveBestIfBetter,
    getRun,
    clearRun,

    saveRun(run) {
      write(runKey(run.mode), run);
    },

    // 중단된 도전을 모두 포기로 끝낸다. 통과한 절은 기록으로 남긴다.
    giveUpAll(total, date) {
      const ended = [];
      for (const mode of MODES) {
        const run = getRun(mode, total);
        if (!run) continue;
        const record = toRecord(run, total, date);
        const isBest = saveBestIfBetter(mode, record);
        clearRun(mode);
        ended.push({ mode, record, isBest });
      }
      return ended;
    },
  };
}
