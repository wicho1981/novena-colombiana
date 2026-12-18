(() => {
  const DATA = window.NOVENA_DATA;
  const STORAGE_KEY = "novena_colombiana_state_v1";

  const AVATAR_COLORS = [
    "#b83c32",
    "#2c6e58",
    "#b87e22",
    "#476a8a",
    "#8e4b3d",
    "#3a7d44",
    "#a85b2c",
    "#5d6d47"
  ];

  // Determinar día automático según la fecha (16–24 de diciembre)
  function detectDefaultDay() {
    const now = new Date();
    const m = now.getMonth(); // 11 = diciembre
    const d = now.getDate();
    if (m === 11 && d >= 16 && d <= 24) {
      return d - 15;
    }
    return 1;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignorar errores de almacenamiento
    }
    return {};
  }

  const persisted = loadState();

  const state = {
    day: Number(persisted.day) >= 1 && Number(persisted.day) <= 9 ? Number(persisted.day) : detectDefaultDay(),
    participants: Array.isArray(persisted.participants) ? persisted.participants : [],
    completedDays: Array.isArray(persisted.completedDays) ? persisted.completedDays : [],
    theme: persisted.theme === "dia" ? "dia" : "noche",
    fontScale: typeof persisted.fontScale === "number" ? persisted.fontScale : 1,
    soundEnabled: persisted.soundEnabled !== false,
    handoffEnabled: persisted.handoffEnabled !== false,
    wakeLockEnabled: persisted.wakeLockEnabled !== false,
    // Estado de sesión de lectura
    view: "home", // home | handoff | reader | finish
    stepIndex: 0, // 0..6
    gozoIndex: -1, // -1 = intro coro, 0..10 = estrofa, 11 = cierre
    gozoViewMode: "single", // single | all
    songIndex: 0,
    turnCursor: 0,
    pendingTarget: null, // { stepIndex, gozoIndex }
    beadStates: {} // { stepId: [bool, bool, bool] }
  };

  let audioCtx = null;
  let wakeLockRef = null;
  let toastTimer = null;

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          day: state.day,
          participants: state.participants,
          completedDays: state.completedDays,
          theme: state.theme,
          fontScale: state.fontScale,
          soundEnabled: state.soundEnabled,
          handoffEnabled: state.handoffEnabled,
          wakeLockEnabled: state.wakeLockEnabled
        })
      );
    } catch {
      // Ignorar
    }
  }

  // Elementos del DOM
  const $ = (id) => document.getElementById(id);

  const views = {
    home: $("view-home"),
    handoff: $("view-handoff"),
    reader: $("view-reader"),
    finish: $("view-finish")
  };

  // Orden litúrgico tradicional colombiano
  function getSteps() {
    const dayObj = DATA.days[state.day - 1];
    return [
      { id: "oracion-todos", short: "Oración inicial", title: "Oración para todos los días", type: "prayer", data: DATA.prayers.todosLosDias },
      { id: "consideracion", short: dayObj.title, title: `Consideración · ${dayObj.title}`, type: "day", data: dayObj },
      { id: "oracion-virgen", short: "A la Virgen", title: "Oración a la Santísima Virgen", type: "prayer", data: DATA.prayers.virgen },
      { id: "oracion-san-jose", short: "A San José", title: "Oración a San José", type: "prayer", data: DATA.prayers.sanJose },
      { id: "gozos", short: "Gozos", title: "Gozos", type: "gozos", data: DATA.gozos },
      { id: "oracion-nino-jesus", short: "Al Niño Jesús", title: "Oración al Niño Jesús", type: "prayer", data: DATA.prayers.ninoJesus },
      { id: "villancicos", short: "Villancicos", title: "Villancicos", type: "villancicos", data: DATA.villancicos }
    ];
  }

  // Audio sintetizado suave con Web Audio API (sin archivos externos)
  function ensureAudio() {
    if (!state.soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playChime(freq = 659.25, duration = 0.45) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc2.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 1.5, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.04);
    osc2.stop(now + duration + 0.04);
  }

  function playTurnBell() {
    playChime(587.33, 0.36);
    setTimeout(() => playChime(880, 0.55), 110);
  }

  function playCelebration() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => playChime(n, 0.7), idx * 120);
    });
  }

  function playNoiseBurst(filterFreq, duration, volume) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.32));
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  function playInstrument(inst) {
    if (!state.soundEnabled) {
      showToast("Sonido silenciado · Actívalo arriba 🔔");
      return;
    }
    if (inst === "maraca") {
      playNoiseBurst(4200, 0.085, 0.16);
      setTimeout(() => playNoiseBurst(5200, 0.07, 0.11), 65);
    } else if (inst === "pandereta") {
      playNoiseBurst(3000, 0.14, 0.2);
      playChime(1480, 0.09);
    } else if (inst === "campana") {
      playChime(1046.5, 0.6);
      playChime(2093, 0.38);
    }
  }

  // Wake lock para mantener la pantalla encendida en lectura
  async function updateWakeLock() {
    const shouldHold = state.wakeLockEnabled && (state.view === "reader" || state.view === "handoff");
    if (shouldHold && "wakeLock" in navigator) {
      if (!wakeLockRef) {
        try {
          wakeLockRef = await navigator.wakeLock.request("screen");
          wakeLockRef.addEventListener("release", () => {
            wakeLockRef = null;
          });
        } catch {
          // Navegador no permitió wake lock
        }
      }
    } else if (wakeLockRef) {
      try {
        await wakeLockRef.release();
      } catch {
        // Ignorar
      }
      wakeLockRef = null;
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      updateWakeLock();
    }
  });

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2200);
  }

  function applyThemeAndPrefs() {
    document.documentElement.setAttribute("data-theme", state.theme);
    document.documentElement.style.setProperty("--reader-scale", String(state.fontScale));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", state.theme === "dia" ? "#f8f0e1" : "#0b1e17");
    }

    $("icon-sun").hidden = state.theme === "dia";
    $("icon-moon").hidden = state.theme !== "dia";
    $("icon-sound-on").hidden = !state.soundEnabled;
    $("icon-sound-off").hidden = state.soundEnabled;
    $("toggle-handoff").checked = state.handoffEnabled;
    $("toggle-wakelock").checked = state.wakeLockEnabled;
  }

  function setView(viewName) {
    state.view = viewName;
    Object.entries(views).forEach(([k, el]) => {
      el.classList.toggle("active", k === viewName);
    });
    $("progress-track").hidden = !(viewName === "reader" || viewName === "handoff");
    updateWakeLock();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function avatarColorFor(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (hash * 31 + name.charCodeAt(i)) % AVATAR_COLORS.length;
    }
    return AVATAR_COLORS[hash];
  }

  function currentReader() {
    if (state.participants.length === 0) return null;
    const idx = ((state.turnCursor % state.participants.length) + state.participants.length) % state.participants.length;
    return state.participants[idx];
  }

  // Renderizado de pantalla de Inicio
  function renderHome() {
    const dayObj = DATA.days[state.day - 1];
    $("selected-day-label").textContent = `Día ${state.day} · ${15 + state.day} dic`;
    $("day-theme-preview").innerHTML = `<strong>${dayObj.title}:</strong> ${dayObj.theme}`;
    $("btn-start").querySelector("span").textContent = `Comenzar ${dayObj.title}`;

    const grid = $("day-grid");
    grid.innerHTML = "";
    DATA.days.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day-btn";
      if (d.day === state.day) btn.classList.add("selected");
      if (state.completedDays.includes(d.day)) btn.classList.add("done");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(d.day === state.day));
      btn.innerHTML = `<span class="day-num">${d.day}</span><span class="day-date">${15 + d.day} dic</span>`;
      btn.addEventListener("click", () => {
        state.day = d.day;
        saveState();
        renderHome();
      });
      grid.appendChild(btn);
    });

    const list = $("people-list");
    list.innerHTML = "";
    if (state.participants.length === 0) {
      const empty = document.createElement("li");
      empty.className = "people-empty";
      empty.textContent = "Opcional: puedes comenzar solo lectura o agregar nombres aquí.";
      list.appendChild(empty);
    } else {
      state.participants.forEach((name, idx) => {
        const li = document.createElement("li");
        li.className = "person-chip";
        const color = avatarColorFor(name);
        const initial = name.trim().charAt(0).toUpperCase() || "?";
        li.innerHTML = `
          <span class="person-avatar" style="background:${color}">${initial}</span>
          <span>${escapeHtml(name)}</span>
          <button type="button" class="person-remove" aria-label="Quitar a ${escapeHtml(name)}">×</button>
        `;
        li.querySelector(".person-remove").addEventListener("click", () => {
          state.participants.splice(idx, 1);
          if (state.turnCursor >= state.participants.length) state.turnCursor = 0;
          saveState();
          renderHome();
        });
        list.appendChild(li);
      });
    }

    $("btn-shuffle").hidden = state.participants.length < 2;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function addParticipant(rawName) {
    const clean = rawName.trim().slice(0, 24);
    if (!clean) return;
    if (state.participants.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      showToast(`${clean} ya está en la lista`);
      return;
    }
    state.participants.push(clean);
    saveState();
    renderHome();
    playChime(783.99, 0.22);
  }

  function updateProgressBar() {
    const steps = getSteps();
    let fraction = (state.stepIndex + 1) / steps.length;
    if (state.stepIndex === 4 && state.gozoViewMode === "single") {
      const gozoFrac = (state.gozoIndex + 1) / (DATA.gozos.stanzas.length + 2);
      fraction = (state.stepIndex + gozoFrac) / steps.length;
    }
    $("progress-fill").style.width = `${Math.min(100, Math.max(8, fraction * 100))}%`;
  }

  function describeReadingTarget(stepIndex, gozoIndex) {
    const step = getSteps()[stepIndex];
    if (step.type === "gozos") {
      if (state.gozoViewMode === "all") return "Todos los Gozos";
      if (gozoIndex === -1) return "Inicio de los Gozos (todos)";
      if (gozoIndex >= DATA.gozos.stanzas.length) return "Cierre de los Gozos";
      return `Estrofa ${gozoIndex + 1} de los Gozos`;
    }
    return step.title;
  }

  function navigateTo(targetStep, targetGozo = -1, { advanceTurn = false, skipHandoff = false } = {}) {
    const steps = getSteps();
    if (targetStep >= steps.length) {
      finishNovena();
      return;
    }
    if (targetStep < 0) {
      setView("home");
      renderHome();
      return;
    }

    if (advanceTurn && state.participants.length > 0) {
      state.turnCursor = (state.turnCursor + 1) % state.participants.length;
    }

    const isVillancicos = steps[targetStep].type === "villancicos";
    const needsHandoff =
      !skipHandoff &&
      !isVillancicos &&
      state.handoffEnabled &&
      state.participants.length >= 2 &&
      !(steps[targetStep].type === "gozos" && state.gozoViewMode === "single" && targetGozo === -1 && targetStep === state.stepIndex);

    state.pendingTarget = { stepIndex: targetStep, gozoIndex: targetGozo };

    if (needsHandoff) {
      const person = currentReader();
      const color = avatarColorFor(person);
      $("handoff-avatar").style.background = color;
      $("handoff-avatar").textContent = person.charAt(0).toUpperCase();
      $("handoff-name").textContent = person;
      $("handoff-reading").textContent = describeReadingTarget(targetStep, targetGozo);
      $("handoff-kicker").textContent =
        steps[targetStep].type === "gozos" ? "Gozos · Cambio de voz" : `Paso ${targetStep + 1} de ${steps.length}`;
      playTurnBell();
      setView("handoff");
      updateProgressBar();
      return;
    }

    commitNavigation(targetStep, targetGozo);
  }

  function commitNavigation(stepIndex, gozoIndex) {
    state.stepIndex = stepIndex;
    state.gozoIndex = gozoIndex;
    renderReader();
    setView("reader");
    updateProgressBar();
  }

  function renderReader() {
    const steps = getSteps();
    const step = steps[state.stepIndex];
    const card = $("reading-card");
    const reader = currentReader();

    $("step-pill").textContent = `Paso ${state.stepIndex + 1} de ${steps.length} · Día ${state.day}`;

    if (reader && step.type !== "villancicos") {
      $("reader-pill").hidden = false;
      $("reader-name-badge").textContent = `Lee: ${reader}`;
      $("reader-dot").style.background = avatarColorFor(reader);
    } else if (step.type === "villancicos") {
      $("reader-pill").hidden = false;
      $("reader-name-badge").textContent = "¡Cantamos todos!";
      $("reader-dot").style.background = "var(--gold)";
    } else {
      $("reader-pill").hidden = true;
    }

    $("rhythm-bar").hidden = !(step.type === "gozos" || step.type === "villancicos");

    const isLast = state.stepIndex === steps.length - 1;
    $("btn-next-label").textContent = isLast ? "Finalizar Novena" : "Siguiente";
    $("btn-prev").disabled = state.stepIndex === 0 && (step.type !== "gozos" || state.gozoIndex <= -1);

    if (step.type === "prayer") {
      const p = step.data;
      const bodyHtml = p.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("");
      let extraHtml = "";
      if (p.closing) {
        extraHtml += `<p class="reading-closing">${escapeHtml(p.closing)}</p>`;
      }
      if (p.note) {
        extraHtml += `<div class="reading-note">${escapeHtml(p.note)}</div>`;
      }
      if (p.counter) {
        if (!state.beadStates[p.id]) {
          state.beadStates[p.id] = p.counter.items.map(() => false);
        }
        const beadsHtml = p.counter.items
          .map(
            (label, idx) => `
          <button type="button" class="bead-btn ${state.beadStates[p.id][idx] ? "lit" : ""}" data-bead-idx="${idx}">
            <span class="candle-dot" aria-hidden="true"></span>
            <span>${escapeHtml(label)}</span>
          </button>`
          )
          .join("");
        extraHtml += `
          <div class="prayer-counter">
            <p class="prayer-counter-label">${escapeHtml(p.counter.label)}</p>
            <div class="beads-row">${beadsHtml}</div>
          </div>`;
      }

      card.innerHTML = `
        <p class="reading-kicker">Oración</p>
        <h2 class="reading-title">${escapeHtml(p.title)}</h2>
        <p class="reading-subtitle">${escapeHtml(p.subtitle)}</p>
        <div class="reading-divider"></div>
        <div class="reading-body">${bodyHtml}</div>
        ${extraHtml}
      `;

      card.querySelectorAll(".bead-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-bead-idx"));
          state.beadStates[p.id][idx] = !state.beadStates[p.id][idx];
          btn.classList.toggle("lit", state.beadStates[p.id][idx]);
          if (state.beadStates[p.id][idx]) {
            playChime(659.25 + idx * 110, 0.35);
          }
        });
      });
    } else if (step.type === "day") {
      const d = step.data;
      const bodyHtml = d.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("");
      card.innerHTML = `
        <p class="reading-kicker">Consideración · ${escapeHtml(d.dateLabel)}</p>
        <h2 class="reading-title">${escapeHtml(d.title)}</h2>
        <p class="reading-subtitle">${escapeHtml(d.theme)}</p>
        <div class="reading-divider"></div>
        <div class="reading-body">${bodyHtml}</div>
      `;
    } else if (step.type === "gozos") {
      renderGozosCard(card);
    } else if (step.type === "villancicos") {
      renderVillancicosCard(card);
    }
  }

  function renderGozosCard(card) {
    const g = DATA.gozos;
    const total = g.stanzas.length;

    const toolbar = `
      <div class="gozos-toolbar">
        <p class="reading-kicker" style="margin:0">Gozos · ${state.gozoViewMode === "all" ? "Vista completa" : "Turno a turno"}</p>
        <button type="button" class="gozo-mode-btn" id="btn-toggle-gozo-mode">
          ${state.gozoViewMode === "all" ? "Ir estrofa por estrofa" : "Ver todos juntos"}
        </button>
      </div>
    `;

    let content = "";

    if (state.gozoViewMode === "all") {
      const stanzasHtml = g.stanzas
        .map(
          (st, idx) => `
          <div class="gozo-stanza-card">
            <div class="gozo-stanza-meta">
              <span>Estrofa ${idx + 1} de ${total}</span>
              ${state.participants.length > 0 ? `<span>Lee: ${escapeHtml(state.participants[(state.turnCursor + idx) % state.participants.length])}</span>` : ""}
            </div>
            ${escapeHtml(st)}
          </div>
          <div class="chorus-banner" style="margin-bottom:14px">
            <span class="chorus-tag">Todos responden</span>
            <p class="chorus-text">${escapeHtml(g.chorus)}</p>
          </div>`
        )
        .join("");

      content = `
        <h2 class="reading-title">Gozos</h2>
        <div class="reading-divider"></div>
        <div class="chorus-banner" style="margin-bottom:16px">
          <span class="chorus-tag">Inicio · Todos juntos</span>
          <p class="chorus-text">${escapeHtml(g.introChorus.join("\n"))}</p>
        </div>
        ${stanzasHtml}
        <div class="chorus-banner">
          <span class="chorus-tag">Cierre · Todos juntos</span>
          <p class="chorus-text">${escapeHtml(g.closing)}</p>
        </div>
      `;
    } else {
      if (state.gozoIndex === -1) {
        content = `
          <h2 class="reading-title">Gozos</h2>
          <p class="reading-subtitle">¡La parte más alegre! Cada persona lee una estrofa y todos respondemos el coro.</p>
          <div class="reading-divider"></div>
          <div class="chorus-banner">
            <span class="chorus-tag">Todos juntos</span>
            <p class="chorus-text">${escapeHtml(g.introChorus.join("\n"))}</p>
          </div>
        `;
      } else if (state.gozoIndex >= total) {
        content = `
          <h2 class="reading-title">Cierre de los Gozos</h2>
          <p class="reading-subtitle">¡Con voz bien fuerte para despedir los Gozos!</p>
          <div class="reading-divider"></div>
          <div class="chorus-banner">
            <span class="chorus-tag">Todos juntos</span>
            <p class="chorus-text">${escapeHtml(g.closing)}</p>
          </div>
        `;
      } else {
        content = `
          <h2 class="reading-title">Gozo ${state.gozoIndex + 1} de ${total}</h2>
          <div class="reading-divider"></div>
          <div class="gozo-stanza-card">${escapeHtml(g.stanzas[state.gozoIndex])}</div>
          <div class="chorus-banner">
            <span class="chorus-tag">Todos responden</span>
            <p class="chorus-text">${escapeHtml(g.chorus)}</p>
          </div>
        `;
      }
    }

    card.innerHTML = toolbar + content;
    $("btn-toggle-gozo-mode").addEventListener("click", () => {
      state.gozoViewMode = state.gozoViewMode === "all" ? "single" : "all";
      renderReader();
      updateProgressBar();
    });
  }

  function renderVillancicosCard(card) {
    const songs = DATA.villancicos;
    const song = songs[state.songIndex] || songs[0];

    const tabsHtml = songs
      .map(
        (s, idx) => `
        <button type="button" class="song-tab ${idx === state.songIndex ? "active" : ""}" data-song-idx="${idx}">
          ${escapeHtml(s.title)}
        </button>`
      )
      .join("");

    const lyricsHtml = song.sections
      .map(
        (sec) => `
        <div class="lyric-block ${sec.type}">
          ${sec.type === "chorus" ? `<span class="chorus-tag" style="display:block">Coro</span>` : ""}
          ${escapeHtml(sec.lines.join("\n"))}
        </div>`
      )
      .join("");

    card.innerHTML = `
      <p class="reading-kicker">Villancicos · ¡A cantar todos!</p>
      <h2 class="reading-title">${escapeHtml(song.title)}</h2>
      <p class="reading-subtitle">${escapeHtml(song.tag)} · Usa las maracas, pandereta o campana abajo</p>
      <div class="reading-divider"></div>
      <div class="song-tabs" role="tablist" aria-label="Elegir villancico">${tabsHtml}</div>
      ${lyricsHtml}
    `;

    card.querySelectorAll(".song-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.songIndex = Number(btn.getAttribute("data-song-idx"));
        renderVillancicosCard(card);
      });
    });
  }

  function handleNext() {
    const steps = getSteps();
    const step = steps[state.stepIndex];

    if (step.type === "gozos" && state.gozoViewMode === "single") {
      if (state.gozoIndex < DATA.gozos.stanzas.length) {
        const nextGozo = state.gozoIndex + 1;
        const isClosing = nextGozo === DATA.gozos.stanzas.length;
        navigateTo(state.stepIndex, nextGozo, {
          advanceTurn: !isClosing,
          skipHandoff: isClosing
        });
        return;
      }
    }

    navigateTo(state.stepIndex + 1, -1, { advanceTurn: true });
  }

  function handlePrev() {
    const steps = getSteps();
    const step = steps[state.stepIndex];

    if (step.type === "gozos" && state.gozoViewMode === "single" && state.gozoIndex > -1) {
      commitNavigation(state.stepIndex, state.gozoIndex - 1);
      return;
    }

    if (state.stepIndex > 0) {
      const prevIdx = state.stepIndex - 1;
      const prevStep = steps[prevIdx];
      const targetGozo = prevStep.type === "gozos" && state.gozoViewMode === "single" ? DATA.gozos.stanzas.length : -1;
      commitNavigation(prevIdx, targetGozo);
    }
  }

  function finishNovena() {
    if (!state.completedDays.includes(state.day)) {
      state.completedDays.push(state.day);
      state.completedDays.sort((a, b) => a - b);
      saveState();
    }
    $("finish-day-label").textContent = `Día ${state.day} completado · ${15 + state.day} de diciembre`;
    const strip = $("completed-strip");
    strip.innerHTML = "";
    for (let i = 1; i <= 9; i++) {
      const div = document.createElement("div");
      div.className = "done-dot" + (state.completedDays.includes(i) ? " complete" : "");
      div.textContent = `D${i}`;
      strip.appendChild(div);
    }
    setView("finish");
    playCelebration();
    launchConfetti();
  }

  function launchConfetti() {
    const canvas = $("confetti-canvas");
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width || 360;
    canvas.height = rect.height || 420;
    const ctx = canvas.getContext("2d");
    const colors = ["#eab95c", "#c23b30", "#f9f1e2", "#47a372", "#ffd97d"];
    const pieces = Array.from({ length: 48 }, () => ({
      x: Math.random() * canvas.width,
      y: -10 - Math.random() * 140,
      r: 3 + Math.random() * 4.5,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 1.8 + Math.random() * 2.4,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1
    }));

    let frames = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (frames > 90) p.alpha = Math.max(0, p.alpha - 0.02);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      frames++;
      if (frames < 160) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  // Índice rápido lateral
  function openIndex() {
    const stepsList = $("drawer-steps");
    stepsList.innerHTML = "";
    getSteps().forEach((s, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drawer-item" + (state.view === "reader" && idx === state.stepIndex ? " active" : "");
      btn.innerHTML = `<span>${idx + 1}. ${escapeHtml(s.short)}</span><span>→</span>`;
      btn.addEventListener("click", () => {
        closeIndex();
        commitNavigation(idx, -1);
      });
      stepsList.appendChild(btn);
    });

    const daysWrap = $("drawer-days");
    daysWrap.innerHTML = "";
    DATA.days.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drawer-day-btn" + (d.day === state.day ? " active" : "");
      btn.textContent = `Día ${d.day}`;
      btn.addEventListener("click", () => {
        state.day = d.day;
        saveState();
        closeIndex();
        if (state.view === "home") renderHome();
        else commitNavigation(1, -1);
        showToast(`Cambiado al ${d.title}`);
      });
      daysWrap.appendChild(btn);
    });

    const songsWrap = $("drawer-villancicos");
    songsWrap.innerHTML = "";
    DATA.villancicos.forEach((song, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "drawer-item";
      btn.innerHTML = `<span>${escapeHtml(song.title)}</span><span>♪</span>`;
      btn.addEventListener("click", () => {
        state.songIndex = idx;
        closeIndex();
        commitNavigation(6, -1);
      });
      songsWrap.appendChild(btn);
    });

    $("drawer-backdrop").hidden = false;
    $("index-drawer").hidden = false;
  }

  function closeIndex() {
    $("drawer-backdrop").hidden = true;
    $("index-drawer").hidden = true;
  }

  // Enlazar eventos
  function bindEvents() {
    $("btn-home").addEventListener("click", () => {
      setView("home");
      renderHome();
    });

    $("btn-theme").addEventListener("click", () => {
      state.theme = state.theme === "noche" ? "dia" : "noche";
      applyThemeAndPrefs();
      saveState();
    });

    $("btn-sound").addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      applyThemeAndPrefs();
      saveState();
      showToast(state.soundEnabled ? "Sonido activado" : "Sonido silenciado");
      if (state.soundEnabled) playChime(783.99, 0.25);
    });

    $("btn-font-up").addEventListener("click", () => {
      state.fontScale = Math.min(1.4, Number((state.fontScale + 0.1).toFixed(2)));
      applyThemeAndPrefs();
      saveState();
    });

    $("btn-font-down").addEventListener("click", () => {
      state.fontScale = Math.max(0.85, Number((state.fontScale - 0.1).toFixed(2)));
      applyThemeAndPrefs();
      saveState();
    });

    $("btn-index").addEventListener("click", openIndex);
    $("btn-close-index").addEventListener("click", closeIndex);
    $("drawer-backdrop").addEventListener("click", closeIndex);

    $("add-person-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("person-input");
      addParticipant(input.value);
      input.value = "";
      input.focus();
    });

    $("quick-chips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-name]");
      if (!btn) return;
      addParticipant(btn.getAttribute("data-name"));
    });

    $("btn-shuffle").addEventListener("click", () => {
      for (let i = state.participants.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.participants[i], state.participants[j]] = [state.participants[j], state.participants[i]];
      }
      state.turnCursor = 0;
      saveState();
      renderHome();
      showToast("¡Turnos revueltos!");
      playChime(659.25, 0.22);
    });

    $("toggle-handoff").addEventListener("change", (e) => {
      state.handoffEnabled = e.target.checked;
      saveState();
    });

    $("toggle-wakelock").addEventListener("change", (e) => {
      state.wakeLockEnabled = e.target.checked;
      saveState();
      updateWakeLock();
    });

    $("btn-start").addEventListener("click", () => {
      state.turnCursor = 0;
      state.beadStates = {};
      navigateTo(0, -1, { advanceTurn: false, skipHandoff: state.participants.length < 2 });
    });

    $("btn-take-phone").addEventListener("click", () => {
      if (state.pendingTarget) {
        commitNavigation(state.pendingTarget.stepIndex, state.pendingTarget.gozoIndex);
      }
    });

    $("btn-skip-person").addEventListener("click", () => {
      if (state.participants.length > 0) {
        state.turnCursor = (state.turnCursor + 1) % state.participants.length;
        const target = state.pendingTarget || { stepIndex: state.stepIndex, gozoIndex: state.gozoIndex };
        navigateTo(target.stepIndex, target.gozoIndex, { advanceTurn: false, skipHandoff: false });
      }
    });

    $("btn-back-from-handoff").addEventListener("click", () => {
      handlePrev();
    });

    $("btn-next").addEventListener("click", handleNext);
    $("btn-prev").addEventListener("click", handlePrev);

    $("btn-sing-more").addEventListener("click", () => {
      commitNavigation(6, -1);
    });

    $("btn-finish-home").addEventListener("click", () => {
      setView("home");
      renderHome();
    });

    // Instrumentos musicales
    document.querySelectorAll(".inst-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inst = btn.getAttribute("data-inst");
        playInstrument(inst);
        btn.classList.add("hit");
        setTimeout(() => btn.classList.remove("hit"), 130);
      });
    });

    // Soporte de teclado
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeIndex();
      if (state.view === "reader" && e.target.tagName !== "INPUT") {
        if (e.key === "ArrowRight") handleNext();
        if (e.key === "ArrowLeft") handlePrev();
      } else if (state.view === "handoff" && e.key === "Enter") {
        if (state.pendingTarget) {
          commitNavigation(state.pendingTarget.stepIndex, state.pendingTarget.gozoIndex);
        }
      }
    });

    // Gesto swipe en lectura (suave para pasar el celular con una mano)
    let touchStartX = 0;
    let touchStartY = 0;
    const readerEl = $("view-reader");
    readerEl.addEventListener(
      "touchstart",
      (e) => {
        if (!e.touches[0]) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );
    readerEl.addEventListener(
      "touchend",
      (e) => {
        if (!e.changedTouches[0]) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 72 && Math.abs(dy) < 48) {
          if (dx < 0) handleNext();
          else handlePrev();
        }
      },
      { passive: true }
    );
  }

  // Arranque
  applyThemeAndPrefs();
  renderHome();
  bindEvents();
})();
