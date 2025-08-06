const policyEl = document.getElementById("policy");
const capacityEl = document.getElementById("capacity");
const streamEl = document.getElementById("stream");

const capacityVal = document.getElementById("capacityVal");
const pointerEl = document.getElementById("pointer");
const hitsEl = document.getElementById("hits");
const missesEl = document.getElementById("misses");
const hitRateEl = document.getElementById("hitRate");
const evictionsEl = document.getElementById("evictions");

const cacheLinesEl = document.getElementById("cacheLines");
const logEl = document.getElementById("log");

const state = {
  stream: [],
  index: 0,
  cache: [],
  tick: 0,
  hits: 0,
  misses: 0,
  evictions: 0,
  lastEvent: null,
  running: false,
  timer: null
};

function parseStream() {
  return streamEl.value
    .split(/\s*,\s*/)
    .map((x) => Number(x))
    .filter((x) => Number.isFinite(x));
}

function log(line) {
  logEl.textContent = `${line}\n` + logEl.textContent;
  logEl.textContent = logEl.textContent.slice(0, 6000);
}

function resetState() {
  state.stream = parseStream();
  state.index = 0;
  state.cache = [];
  state.tick = 0;
  state.hits = 0;
  state.misses = 0;
  state.evictions = 0;
  state.lastEvent = null;
  render();
}

function entryTemplate(value, tick) {
  return { value, insertedAt: tick, lastUsed: tick, frequency: 1 };
}

function selectVictim(cache, policy) {
  if (!cache.length) return -1;

  if (policy === "fifo") {
    let idx = 0;
    let best = cache[0].insertedAt;
    for (let i = 1; i < cache.length; i += 1) {
      if (cache[i].insertedAt < best) {
        best = cache[i].insertedAt;
        idx = i;
      }
    }
    return idx;
  }

  if (policy === "lru") {
    let idx = 0;
    let best = cache[0].lastUsed;
    for (let i = 1; i < cache.length; i += 1) {
      if (cache[i].lastUsed < best) {
        best = cache[i].lastUsed;
        idx = i;
      }
    }
    return idx;
  }

  // LFU tie-break by oldest insertion.
  let idx = 0;
  for (let i = 1; i < cache.length; i += 1) {
    const a = cache[i];
    const b = cache[idx];
    if (a.frequency < b.frequency || (a.frequency === b.frequency && a.insertedAt < b.insertedAt)) {
      idx = i;
    }
  }
  return idx;
}

function step() {
  if (state.index >= state.stream.length) {
    state.running = false;
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = null;
    }
    log("Simulation complete");
    render();
    return;
  }

  const req = state.stream[state.index];
  const policy = policyEl.value;
  const capacity = Number(capacityEl.value);
  state.tick += 1;

  const found = state.cache.find((e) => e.value === req);
  if (found) {
    found.lastUsed = state.tick;
    found.frequency += 1;
    state.hits += 1;
    state.lastEvent = { type: "hit", value: req };
    log(`HIT  req=${req}`);
  } else {
    state.misses += 1;
    if (state.cache.length >= capacity) {
      const victimIndex = selectVictim(state.cache, policy);
      const victim = state.cache[victimIndex];
      state.cache.splice(victimIndex, 1);
      state.evictions += 1;
      log(`MISS req=${req} evict=${victim.value} policy=${policy.toUpperCase()}`);
    } else {
      log(`MISS req=${req} (cold insert)`);
    }
    state.cache.push(entryTemplate(req, state.tick));
    state.lastEvent = { type: "miss", value: req };
  }

  state.index += 1;
  render();
}

function run() {
  if (state.running) return;
  state.running = true;
  state.timer = setInterval(() => {
    if (!state.running) return;
    step();
  }, 240);
}

function render() {
  capacityVal.textContent = capacityEl.value;

  const total = state.hits + state.misses;
  const rate = total ? (state.hits / total) * 100 : 0;

  pointerEl.textContent = `${state.index} / ${state.stream.length}`;
  hitsEl.textContent = String(state.hits);
  missesEl.textContent = String(state.misses);
  hitRateEl.textContent = `${rate.toFixed(1)}%`;
  evictionsEl.textContent = String(state.evictions);

  cacheLinesEl.textContent = "";
  for (const entry of state.cache) {
    const card = document.createElement("div");
    card.className = "line";

    if (state.lastEvent && state.lastEvent.value === entry.value) {
      card.classList.add(state.lastEvent.type === "hit" ? "hit" : "miss");
    }

    card.innerHTML = `
      <div class="value">${entry.value}</div>
      <div class="meta">freq=${entry.frequency} | ins=${entry.insertedAt} | use=${entry.lastUsed}</div>
    `;
    cacheLinesEl.appendChild(card);
  }
}

document.getElementById("step").addEventListener("click", () => {
  state.running = false;
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
  step();
});

document.getElementById("run").addEventListener("click", run);
document.getElementById("reset").addEventListener("click", () => {
  state.running = false;
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  resetState();
  log("State reset");
});

document.getElementById("random").addEventListener("click", () => {
  const len = 18;
  const max = 12;
  const values = Array.from({ length: len }, () => Math.floor(Math.random() * max));
  streamEl.value = values.join(",");
  resetState();
  log("Random reference stream generated");
});

for (const el of [capacityEl, policyEl, streamEl]) {
  el.addEventListener("input", render);
}

resetState();
log("Ready");
