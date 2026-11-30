(() => {
  const {STEPS, STATES, client} = window.SonCoreApi;
  const $ = id => document.getElementById(id);
  let cur = {state: "Idle", jobId: null, revision: 0}, last = "", mode = "start";
  const FINAL = ["Idle", "Completed", "Cancelled", "Failed"];

  // ---------- Zeit: Datum + Uhrzeit ohne Sekunden ----------
  const pad = n => String(n).padStart(2, "0");
  const dayKey = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  const stamp = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}. · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const showToday = () => { $("today").textContent = new Date().toLocaleDateString(window.SonI18n.locale(), {weekday: "long", day: "numeric", month: "long"}); };
  showToday();

  // ---------- Splash ----------
  (function splash() {
    const splashEl = $("splash"), main = document.querySelector("main");
    let finished = false, shown = false;
    try { shown = sessionStorage.getItem("sonworks.intro.v2") === "1"; } catch {}
    const finish = () => {
      if (finished) return; finished = true;
      try { sessionStorage.setItem("sonworks.intro.v2", "1"); } catch {}
      splashEl.classList.add("hide"); main.classList.add("ready");
      setTimeout(() => splashEl.remove(), 550);
    };
    if (shown || matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
    $("splash-skip").onclick = finish;
    setTimeout(finish, 2200);
  })();

  // ---------- Seiten ----------
  document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
    document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("on", x === b));
    document.querySelectorAll(".page").forEach(p => p.hidden = p.id !== "page-" + b.dataset.page);
    if (b.dataset.page === "history") renderChat();
    scrollTo(0, 0);
  });

  // ---------- Chat / Verlauf (nur auf diesem Handy gespeichert) ----------
  const loadChat = () => { try { return JSON.parse(localStorage.getItem("soncore.chat") || "[]"); } catch { return []; } };
  let chat = loadChat();
  function say(text, who = "sys", kind = "") {
    chat.push({t: Date.now(), who, text, kind});
    chat = chat.slice(-300);
    localStorage.setItem("soncore.chat", JSON.stringify(chat));
    renderChat();
  }
  function bubbles(el, items) {
    el.textContent = "";
    let day = "";
    for (const m of items) {
      const d = new Date(m.t);
      if (dayKey(d) !== day) { day = dayKey(d); const s = document.createElement("span"); s.className = "day"; s.textContent = day === dayKey(new Date()) ? "HEUTE · " + day : day; el.append(s); }
      const b = document.createElement("div"); b.className = "b" + (m.who === "me" ? " me" : "") + (m.kind ? " " + m.kind : "");
      b.textContent = m.text;
      const sm = document.createElement("small"); sm.textContent = stamp(d); b.append(sm);
      el.append(b);
    }
  }
  function renderChat() {
    bubbles($("chat-recent"), chat.slice(-4));
    const q = $("history-search").value.trim().toLowerCase();
    const filtered = q ? chat.filter(m => m.text.toLowerCase().includes(q)) : chat;
    bubbles($("chat-all"), filtered);
    if (q && !filtered.length) { $("chat-all").textContent = ""; $("chat-all").classList.add("empty-search"); }
    else $("chat-all").classList.remove("empty-search");
  }
  $("history-search").oninput = renderChat;
  $("btn-clear-history").onclick = () => { if (confirm("Verlauf auf diesem Handy leeren? (Am PC bleibt alles erhalten.)")) { chat = []; localStorage.removeItem("soncore.chat"); renderChat(); } };

  // ---------- Zeitstrahl je Auftrag ----------
  const loadTl = () => { try { return JSON.parse(localStorage.getItem("soncore.timeline") || "{}"); } catch { return {}; } };
  let tl = loadTl();
  function trackStep(s, def) {
    if (!s.jobId) return;
    const list = tl[s.jobId] ||= [];
    const key = s.state + "|" + s.revision;
    if (list.some(x => x.k === key)) return;
    list.push({k: key, t: Date.now(), label: def.label, detail: s.detail || "", tone: def.tone});
    for (const id of Object.keys(tl).slice(0, -5)) delete tl[id]; // nur die letzten 5 Aufträge behalten
    localStorage.setItem("soncore.timeline", JSON.stringify(tl));
  }
  function renderTimeline(s) {
    const ol = $("timeline"); ol.textContent = "";
    const list = (s.jobId && tl[s.jobId]) || [];
    list.slice(-4).forEach((x, i, arr) => {
      const li = document.createElement("li");
      const isLast = i === arr.length - 1, isNow = isLast && !FINAL.includes(s.state);
      li.className = isNow ? "now" : x.tone === "bad" ? "bad" : "";
      const tm = document.createElement("time"); tm.textContent = isNow ? "JETZT · " + stamp(new Date(x.t)) : stamp(new Date(x.t));
      // Nur beim aktuellen Schritt die Erklärung zeigen, sonst bleibt der Zeitstrahl kurz
      const tx = document.createElement("div"); tx.textContent = x.label + (isLast && x.detail && x.detail !== x.label ? " – " + x.detail : "");
      li.append(tm, tx); ol.append(li);
    });
  }

  // ---------- Diff: mehrere Dateien einzeln durchblättern + leichte Syntax-Hervorhebung ----------
  // Trennt an jeder "--- "-Zeile (Beginn eines neuen Dateiblocks im Unified-Diff-Format).
  function parseDiffFiles(diff) {
    const files = []; let cur = null;
    for (const line of diff.split("\n")) {
      if (line.startsWith("--- ")) { cur = {name: null, text: [line]}; files.push(cur); continue; }
      if (!cur) { cur = {name: null, text: []}; files.push(cur); }
      cur.text.push(line);
      if (line.startsWith("+++ ") && !cur.name) cur.name = line.replace(/^\+\+\+ (a\/|b\/)?/, "").trim() || null;
    }
    files.forEach((f, i) => { f.text = f.text.join("\n"); if (!f.name) f.name = "Datei " + (i + 1); });
    return files;
  }
  const escapeHtml = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // Grobe, sprachunabhängige Heuristik (kein echter Parser) – reicht für eine Anzeige.
  const TOKEN_RE = /(\/\/[^\n]*|#[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|(\b(?:function|const|let|var|return|if|else|for|while|class|new|import|from|export|async|await|try|catch|def|elif|public|private|static|void|int|string|bool|using|namespace|null|undefined|None|True|False|true|false|this|self)\b)/g;
  function highlightCode(escaped) {
    return escaped.replace(TOKEN_RE, (m, strOrCom, num, kw) => {
      if (strOrCom) return `<span class="tok-${strOrCom[0] === "/" || strOrCom[0] === "#" ? "com" : "str"}">${strOrCom}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      if (kw) return `<span class="tok-kw">${kw}</span>`;
      return m;
    });
  }
  let diffFiles = [];
  function renderDiffFile(i) {
    const f = diffFiles[i]; if (!f) return;
    const el = $("diff"); el.innerHTML = "";
    for (const l of f.text.split("\n")) {
      const span = document.createElement("span");
      const isAdd = l.startsWith("+") && !l.startsWith("+++"), isDel = l.startsWith("-") && !l.startsWith("---");
      const isMeta = l.startsWith("---") || l.startsWith("+++") || l.startsWith("@@") || l.startsWith("diff ");
      span.className = isAdd ? "add" : isDel ? "del" : isMeta ? "meta" : "";
      const escaped = escapeHtml(l);
      span.innerHTML = (isAdd || isDel || isMeta ? escaped : highlightCode(escaped)) + "\n";
      el.append(span);
    }
  }
  function renderDiff(diff) {
    const el = $("diff"), tabsEl = $("diff-files");
    if (!diff) { el.classList.remove("show"); el.textContent = ""; tabsEl.hidden = true; tabsEl.innerHTML = ""; diffFiles = []; return; }
    diffFiles = parseDiffFiles(diff);
    tabsEl.innerHTML = "";
    if (diffFiles.length > 1) {
      tabsEl.hidden = false;
      diffFiles.forEach((f, i) => {
        const b = document.createElement("button");
        b.textContent = f.name; b.className = i === 0 ? "on" : "";
        b.onclick = () => { renderDiffFile(i); tabsEl.querySelectorAll("button").forEach((x, j) => x.classList.toggle("on", j === i)); };
        tabsEl.append(b);
      });
    } else tabsEl.hidden = true;
    renderDiffFile(0);
    el.classList.add("show");
  }

  // ---------- Abgeschlossene Aufträge aus dem Dashboard löschen (bleibt am PC/Discord erhalten) ----------
  const loadDismissed = () => { try { return JSON.parse(localStorage.getItem("soncore.dismissed") || "[]"); } catch { return []; } };
  let dismissed = loadDismissed(), lastRaw = null;

  // ---------- Status ----------
  function render(rawS) {
    cur = rawS;
    const jobKey = rawS.jobId ? rawS.jobId + "|" + rawS.revision : null;
    const isDone = FINAL.includes(rawS.state);
    const wasDismissed = isDone && jobKey && dismissed.includes(jobKey);
    $("btn-delete-job").hidden = !(isDone && jobKey && !wasDismissed);
    // Gelöscht heißt: auf diesem Handy wie "kein Auftrag" anzeigen. Der echte Zustand bleibt
    // unverändert (Host/Discord), und `cur` oben bleibt der echte Auftrag für etwaige Aktionen.
    const s = wasDismissed ? {state: "Idle", jobId: null, revision: 0, detail: "", fileSet: null} : rawS;
    const def = STATES[s.state] || STATES.Idle;
    trackStep(s, def);
    $("state").textContent = def.label; $("state").className = "state state--" + def.tone;
    $("job-title").textContent = s.title || (s.jobId ? "Aktueller Auftrag" : "Noch kein Auftrag");
    $("detail").textContent = s.jobId ? (s.fileSet ? "Dateisatz " + s.fileSet + " · Revision " + s.revision : "Revision " + s.revision) : "Tippe auf + und schreib, was SonWorks tun soll.";
    // Rückfrage der KI und angebotene Lösungen (Blockiert/ungewiss) kommen vom Host; nur diese sind erlaubt.
    $("question").hidden = !s.question; $("question").textContent = s.question ? "Rückfrage: " + s.question : "";
    const res = Array.isArray(s.resolutions) ? s.resolutions : [];
    const resKey = s.jobId + "|" + s.revision + "|" + res.map(r => r.id).join(",");
    if ($("resolutions").dataset.key !== resKey) {
      $("resolutions").dataset.key = resKey;
      $("resolutions").replaceChildren(...res.map(r => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "resolution"; b.textContent = r.label;
        b.onclick = () => send("resolve", null, r);
        return b;
      }));
    }
    $("resolutions").hidden = res.length === 0;
    renderTimeline(s); renderDiff(s.diff);

    // Hexagon oben links: nur solange gearbeitet wird
    const busy = !FINAL.includes(s.state);
    const stepIdx = def.step >= 0 ? def.step : (s.resumeTo && STATES[s.resumeTo] ? STATES[s.resumeTo].step : 0);
    const pct = Math.round((Math.max(0, stepIdx) + 0.5) / STEPS.length * 100); // nie 100 %, solange gearbeitet wird
    $("hex").hidden = !busy; $("hex-pct").textContent = pct + "%";
    $("hex-fill").style.strokeDasharray = pct + " 100";

    // Tasten
    const can = a => def.can.includes(a);
    $("btn-approve").disabled = !can("approve");
    $("btn-correct").disabled = !can("correct");
    $("btn-stop").disabled = !can("stop");
    $("btn-resume").hidden = !can("resume"); $("btn-pause").hidden = can("resume");
    $("btn-pause").disabled = !can("pause");
    $("btn-new").disabled = busy;
    $("orb-hint").textContent = can("approve") ? "✓ freigeben · ✎ nachbessern · ■ stoppen"
      : can("answer") ? "Antwort unten eingeben · ■ stoppen"
      : res.length ? "Lösung oben wählen · ■ stoppen"
      : can("resume") ? "▶ weiter · ■ stoppen" : busy ? "SonWorks arbeitet … ⏸ pausieren · ■ stoppen" : "+ neuer Auftrag";
    if (busy && mode === "start") setMode(can("answer") ? "answer" : can("correct") ? "correct" : "none");
    if (!busy && mode !== "start") setMode("start");
    if (can("answer") && mode !== "answer") setMode("answer");
    if (!can("answer") && mode === "answer") setMode(can("correct") ? "correct" : "none");
    if (can("correct") && mode === "none") setMode("correct");

    if (s.state + "|" + s.revision !== last) {
      const first = last === ""; last = s.state + "|" + s.revision;
      // Im Chat nur, was dich betrifft: Freigabe nötig, fertig, Probleme. Zwischenschritte stehen im Zeitstrahl.
      const important = ["AwaitingApproval", "AwaitingAnswer", "Completed", "Blocked", "ExecutionUncertain", "Failed", "Cancelled"];
      if (!first && important.includes(s.state)) say(def.label + (s.detail ? " – " + s.detail : ""), "sys", def.tone === "bad" ? "warn" : "");
    }
  }

  function setMode(m) {
    mode = m;
    const box = $("message");
    box.disabled = m === "none"; $("btn-send").disabled = m === "none"; $("fileset").disabled = m !== "start";
    box.placeholder = m === "answer" ? "Deine Antwort …" : m === "correct" ? "Was soll nachgebessert werden?" : m === "none" ? "Warte, bis SonWorks fertig ist …" : "Neuer Auftrag …";
    $("composer-mode").textContent = m === "answer" ? "Antwort: SonWorks arbeitet danach weiter." : m === "correct" ? "Korrektur: SonWorks arbeitet das Ergebnis noch einmal nach." : m === "none" ? "Während SonWorks arbeitet, kannst du pausieren oder stoppen." : "Neuer Auftrag: Ausführung → Prüfung → deine Freigabe.";
  }

  let offStreak = 0;
  function setConn(kind) {
    const label = {demo: "Demo", on: client.relay ? "verbunden · Server" : "verbunden", off: "getrennt", auth: "Schlüssel ungültig", pcoff: "PC offline"}[kind];
    $("conn").className = "conn conn--" + kind; $("conn").textContent = label;
    $("conn-mini").textContent = label; $("conn-mini").className = "state state--" + (kind === "on" ? "ok" : kind === "demo" ? "idle" : "bad");
    // Hält "getrennt" trotz echter Erreichbarkeit über Safari manchmal an (iOS merkt sich
    // fehlgeschlagene Namensauflösungen installierter Home-Bildschirm-Apps zwischen) –
    // nach ein paar erfolglosen Versuchen in der installierten App einen konkreten Tipp zeigen.
    offStreak = kind === "off" ? offStreak + 1 : 0;
    if (offStreak === 4 && matchMedia("(display-mode: standalone)").matches) {
      $("connection-settings").open = true;
      $("connection-feedback").textContent = "PC weiterhin nicht erreichbar. Falls derselbe Link in Safari funktioniert, hilft oft: iPhone einmal neu starten (iOS merkt sich fehlgeschlagene Verbindungsversuche installierter Apps zwischen).";
    }
  }

  async function poll() {
    try { const s = await client.status(); lastRaw = s; render(s); setConn(client.mock ? "demo" : "on"); trySendPending(); }
    catch (e) {
      const m = String(e.message);
      if (m === "account") { showAccountGate("Deine Anmeldung ist abgelaufen. Bitte erneut anmelden."); return; }
      if (m === "busy") return;   // Server bremst kurz: Anzeige so lassen, nächste Abfrage kommt gleich
      setConn(m === "401" ? "auth" : m === "pc-offline" ? "pcoff" : "off");
    }
  }

  // ---------- Mehr-Menü: Rundknopf öffnet einen Fächer kleinerer Blasen darüber ----------
  function layoutFan() {
    const items = [...$("orb-fan").children].filter(el => !el.hidden);
    const n = items.length, radius = 54, spread = n > 1 ? 70 : 0, start = -90 - spread / 2;
    items.forEach((el, i) => {
      const deg = n > 1 ? start + (spread * i) / (n - 1) : -90;
      const rad = deg * Math.PI / 180;
      el.style.setProperty("--fx", (Math.cos(rad) * radius).toFixed(1) + "px");
      el.style.setProperty("--fy", (Math.sin(rad) * radius).toFixed(1) + "px");
    });
  }
  function closeFan() { $("orb-menu").classList.remove("open"); $("btn-menu").setAttribute("aria-expanded", "false"); }
  function openFan() { layoutFan(); $("orb-menu").classList.add("open"); $("btn-menu").setAttribute("aria-expanded", "true"); }
  $("btn-menu").onclick = e => { e.stopPropagation(); $("orb-menu").classList.contains("open") ? closeFan() : openFan(); };
  document.addEventListener("click", e => { if (!$("orb-menu").contains(e.target)) closeFan(); });
  $("btn-delete-job").onclick = () => {
    closeFan();
    if (!cur.jobId) return;
    if (!confirm("Diesen abgeschlossenen Auftrag aus dem Dashboard löschen? Am PC/Discord bleibt alles erhalten.")) return;
    const key = cur.jobId + "|" + cur.revision;
    if (!dismissed.includes(key)) { dismissed.push(key); dismissed = dismissed.slice(-20); localStorage.setItem("soncore.dismissed", JSON.stringify(dismissed)); }
    if (lastRaw) render(lastRaw);
  };

  let lastSendOffline = false;
  async function send(action, text, resolution, opts = {}) {
    if (!opts.silent) {
      if (action === "stop" && !confirm("Auftrag wirklich stoppen?")) return false;
      if (action === "approve" && !confirm("Ergebnis freigeben und ins Projekt übernehmen?")) return false;
      if (action === "resolve" && !confirm(resolution.label + "?")) return false;
    }
    const payload = {action, jobId: cur.jobId, revision: cur.revision, fileSet: $("fileset").value};
    if (action === "start" || action === "correct" || action === "answer") payload.instruction = text;
    if (action === "resolve") payload.option = resolution.id;
    if (action === "approve") payload.approvalId = cur.approvalId;
    lastSendOffline = false;
    try {
      const r = await client.command(payload);
      if (!r.ok) { say("⚠ " + r.error, "sys", "warn"); return false; }
    } catch (e) {
      const m = String(e.message);
      lastSendOffline = m !== "401" && m !== "account";
      if (!opts.silent) say(m === "401" ? "⚠ Schlüssel ungültig – bitte neu verbinden." : lastSendOffline ? "⚠ PC nicht erreichbar – wird gespeichert und automatisch nachgesendet, sobald wieder verbunden." : "⚠ Anmeldung abgelaufen.", "sys", "warn");
      return false;
    }
    poll(); return true;
  }

  // ---------- Nachrichten zwischenspeichern, wenn der PC gerade nicht erreichbar ist ----------
  // Nur start/correct/answer (Composer-Eingaben) – Freigeben/Stoppen/Pause sollen nie "nachgeholt"
  // werden, falls sich der Zustand inzwischen geändert hat.
  function loadPending() { try { return JSON.parse(localStorage.getItem("soncore.pending") || "null"); } catch { return null; } }
  let pending = loadPending();
  function setPending(p) {
    pending = p;
    if (p) localStorage.setItem("soncore.pending", JSON.stringify(p)); else localStorage.removeItem("soncore.pending");
    $("pending-note").hidden = !p;
    if (p) $("pending-note").textContent = "⏳ „" + p.text + "“ wartet auf Verbindung und wird automatisch gesendet.";
  }
  async function trySendPending() {
    if (!pending || sendingPending) return;
    sendingPending = true;
    const {action, text} = pending;
    const ok = await send(action, text, null, {silent: true});
    if (ok) { setPending(null); say("✓ Nachgeholt: „" + text + "“", "sys"); }
    else if (!lastSendOffline) { setPending(null); } // vom Server abgelehnt (z.B. Zustand passt nicht mehr) – nicht endlos wiederholen
    sendingPending = false;
  }
  let sendingPending = false;
  setPending(pending); // Hinweis beim Start wiederherstellen, falls noch was offen war

  // ---------- Freigeben direkt aus der Push-Benachrichtigung ----------
  // Der "Freigeben"-Knopf auf der System-Benachrichtigung selbst ist schon die
  // bewusste Entscheidung des Nutzers – deshalb hier kein zusätzliches confirm().
  async function quickApprove(jobId, revision, approvalId) {
    if (!jobId || String(cur.jobId) !== String(jobId) || String(cur.revision) !== String(revision)) {
      say("⚠ Der Auftrag hat sich seit dem Hinweis geändert – bitte in der App prüfen.", "sys", "warn"); return;
    }
    if (!(STATES[cur.state]?.can || []).includes("approve")) {
      say("⚠ Freigabe nicht mehr möglich – bitte Status prüfen.", "sys", "warn"); return;
    }
    try {
      const r = await client.command({action: "approve", jobId, revision: cur.revision, approvalId, fileSet: cur.fileSet});
      say(r.ok ? "✓ Direkt aus der Benachrichtigung freigegeben." : "⚠ " + r.error, "sys", r.ok ? "" : "warn");
    } catch (e) { say(String(e.message) === "401" ? "⚠ Schlüssel ungültig – bitte neu verbinden." : "⚠ PC nicht erreichbar.", "sys", "warn"); }
    poll();
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => {
    if (e.data?.type === "sonworks-quick-approve") quickApprove(e.data.jobId, e.data.revision, e.data.approvalId);
  });
  (function checkQuickApproveLink() {
    const hp = new URLSearchParams(location.hash.replace(/^#/, ""));
    if (hp.get("action") !== "approve") return;
    const jobId = hp.get("jobId"), revision = hp.get("revision"), approvalId = hp.get("approvalId");
    history.replaceState(null, "", location.pathname);
    // Status/Verbindung müssen erst einmal angekommen sein, bevor cur.jobId gesetzt ist.
    setTimeout(() => quickApprove(jobId, revision, approvalId), 1200);
  })();

  for (const a of ["approve", "pause", "resume", "stop"]) $("btn-" + a).onclick = () => send(a);
  $("btn-correct").onclick = () => { setMode("correct"); $("chat-card").open = true; $("message").focus(); };
  $("btn-new").onclick = () => { setMode("start"); $("chat-card").open = true; $("message").focus(); };
  $("message").addEventListener("input", e => { e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; });
  $("composer").onsubmit = async e => {
    e.preventDefault();
    const text = $("message").value.trim();
    if (!text) { $("message").focus(); return; }
    say(text, "me");
    const action = mode === "answer" ? "answer" : mode === "correct" ? "correct" : "start";
    const ok = await send(action, text);
    if (ok || lastSendOffline) { $("message").value = ""; $("message").style.height = ""; }
    if (!ok && lastSendOffline) setPending({action, text, t: Date.now()});
  };
  $("pending-note").onclick = () => { if (pending && confirm("Wartende Nachricht „" + pending.text + "“ verwerfen?")) setPending(null); };

  // ---------- Design: zwei Farben, Mischung, Glas (gilt für Handy und PC) ----------
  const PRESETS = [["#7f5cff", "#00d5ff"], ["#ff4f8b", "#ffb547"], ["#2bd99f", "#3b82ff"], ["#8a94a3", "#dfe6ef"], ["#ff5d3b", "#7f5cff"], ["#00d5ff", "#7dffb2"]];
  // Vollständige Design-Pakete (Farben+Mischung+Glas) – ein Tipp setzt alles zusammen,
  // statt die drei Regler einzeln zu bedienen. "Holo Classic" ist eine Erinnerung an das
  // ursprüngliche graue Holo-V3-Design der Desktop-App.
  const THEMES = [
    {name: "Aurora", c1: "#7f5cff", c2: "#00d5ff", mix: "clouds", glass: "clear"},
    {name: "Sonnenuntergang", c1: "#ff4f8b", c2: "#ffb547", mix: "linear", glass: "milk"},
    {name: "Tiefsee", c1: "#2bd99f", c2: "#3b82ff", mix: "clouds", glass: "clear"},
    {name: "Lava", c1: "#ff5d3b", c2: "#7f5cff", mix: "linear", glass: "clear"},
    {name: "Minze", c1: "#00d5ff", c2: "#7dffb2", mix: "clouds", glass: "milk"},
    {name: "Holo Classic", c1: "#4da3ff", c2: "#9fe6ff", mix: "solid", glass: "matt"},
    {name: "Mitternacht", c1: "#3b3f6b", c2: "#6c63ff", mix: "solid", glass: "matt"},
    {name: "Mono", c1: "#8a94a3", c2: "#dfe6ef", mix: "solid", glass: "matt"}
  ];
  const HEX = /^#[0-9a-fA-F]{6}$/;
  let design = {c1: "#7f5cff", c2: "#00d5ff", mix: "clouds", glass: "clear", lang: window.SonI18n.lang};
  function valid(d) { return d && HEX.test(d.c1) && HEX.test(d.c2) && ["clouds", "linear", "solid"].includes(d.mix) && ["clear", "milk", "matt"].includes(d.glass) && (d.lang === undefined || ["de", "en"].includes(d.lang)); }
  function applyDesign(d) {
    design = d;
    // Sprache gilt gemeinsam mit dem PC (design.json); ältere PCs liefern keine, dann die lokale behalten
    if (d.lang) { if (window.SonI18n.set(d.lang)) showToday(); } else design = {...d, lang: window.SonI18n.lang};
    document.querySelectorAll("#lang button").forEach(b => b.classList.toggle("on", b.dataset.v === window.SonI18n.lang));
    const root = document.documentElement.style;
    root.setProperty("--c1", d.c1); root.setProperty("--c2", d.c2);
    document.body.className = document.body.className.replace(/\b(mix|glass)-\w+/g, "").trim() + ` mix-${d.mix} glass-${d.glass}`;
    $("c1").value = d.c1; $("c2").value = d.c2;
    document.querySelectorAll("#mix button").forEach(b => b.classList.toggle("on", b.dataset.v === d.mix));
    document.querySelectorAll("#glass button").forEach(b => b.classList.toggle("on", b.dataset.v === d.glass));
    document.querySelectorAll("#presets button").forEach(b => b.classList.toggle("on", b.dataset.c1 === d.c1.toLowerCase() && b.dataset.c2 === d.c2.toLowerCase()));
    document.querySelectorAll("#themes button").forEach(b => b.classList.toggle("on", b.dataset.c1 === d.c1.toLowerCase() && b.dataset.c2 === d.c2.toLowerCase() && b.dataset.mix === d.mix && b.dataset.glass === d.glass));
    document.querySelector('meta[name="theme-color"]').content = d.c1;
  }
  let saveTimer, designVersion = 0, designPending = false, saveChain = Promise.resolve();
  function changeDesign(patch) {
    const d = {...design, ...patch};
    if (!valid(d)) return;
    const version = ++designVersion; designPending = true;
    applyDesign(d);
    localStorage.setItem("soncore.design", JSON.stringify(d));
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveChain = saveChain.then(async () => {
        if (version !== designVersion) return;
        try { await client.saveDesign(d); if (version === designVersion) { designPending = false; $("design-sync").textContent = client.mock ? "Demo: nur auf diesem Handy gespeichert." : "Gespeichert · gilt für Handy und PC."; } }
        catch { if (version === designVersion) $("design-sync").textContent = "Auf dem Handy gespeichert; PC nicht erreichbar."; }
      });
    }, 400);
  }
  for (const [c1, c2] of PRESETS) {
    const b = document.createElement("button");
    b.dataset.c1 = c1; b.dataset.c2 = c2; b.style.background = `linear-gradient(135deg,${c1} 50%,${c2} 50%)`; b.setAttribute("aria-label", "Farbvorlage");
    b.onclick = () => changeDesign({c1, c2}); $("presets").append(b);
  }
  for (const t of THEMES) {
    const b = document.createElement("button");
    b.dataset.c1 = t.c1; b.dataset.c2 = t.c2; b.dataset.mix = t.mix; b.dataset.glass = t.glass;
    b.style.background = `linear-gradient(135deg,${t.c1},${t.c2})`;
    b.innerHTML = `<span>${t.name}</span>`;
    b.onclick = () => changeDesign({c1: t.c1, c2: t.c2, mix: t.mix, glass: t.glass});
    $("themes").append(b);
  }
  $("c1").oninput = e => changeDesign({c1: e.target.value});
  $("c2").oninput = e => changeDesign({c2: e.target.value});
  document.querySelectorAll("#mix button").forEach(b => b.onclick = () => changeDesign({mix: b.dataset.v}));
  document.querySelectorAll("#glass button").forEach(b => b.onclick = () => changeDesign({glass: b.dataset.v}));
  document.querySelectorAll("#lang button").forEach(b => b.onclick = () => changeDesign({lang: b.dataset.v}));
  try { const saved = JSON.parse(localStorage.getItem("soncore.design") || "null"); if (valid(saved)) design = saved; } catch {}
  applyDesign(design);
  async function syncDesign() {
    if (designPending) return;
    const version = designVersion;
    try { const d = await client.design(); if (!designPending && version === designVersion && valid(d) && JSON.stringify(d) !== JSON.stringify(design)) { applyDesign(d); localStorage.setItem("soncore.design", JSON.stringify(d)); } } catch {}
  }

  // ---------- Geführte Einführung ----------
  const TOUR_KEY = "sonworks.onboarding.v1";
  const TOUR = [
    {page: "start", target: "#composer", title: "Auftrag schreiben", text: "Hier schreibst du, was SonWorks für dich tun soll – z. B. „Füge einen Highscore-Bonus hinzu“. Mit dem Pfeil schickst du es ab."},
    {page: "start", target: "#orbs", title: "Steuerung", text: "✓ gibt das Ergebnis frei, ✎ fordert eine Korrektur an, ⏸/▶ pausiert bzw. setzt fort, ■ stoppt. Der bunte + Knopf startet einen neuen Auftrag."},
    {page: "start", target: "#btn-menu", title: "Mehr", text: "Dieser Knopf klappt seltenere Aktionen auf – z. B. einen abgeschlossenen Auftrag wieder aus dem Dashboard löschen."},
    {page: "history", target: "#page-history .glass", title: "Verlauf", text: "Hier siehst du alles, was SonWorks bisher für dich gemacht hat."},
    {page: "projects", target: "#page-projects .glass", title: "Projekte", text: "Die Dateisätze, die du am PC eingerichtet hast. Daraus wählst du, wenn du einen Auftrag startest."},
    {page: "settings", open: "connection-settings", target: "#connection-settings", title: "Verbindung zum PC", text: "Hier verbindest du die App einmalig mit deinem SonWorks-PC – per QR-Code scannen oder Link einfügen."},
    {page: "settings", open: "push-settings", target: "#push-settings", title: "Hinweise", text: "Aktiviere das, um einen Hinweis aufs Handy zu bekommen, sobald SonWorks deine Freigabe braucht – auch bei geschlossener App."}
  ];
  let tourIdx = 0, tourPrevTarget = null;
  function tourGotoPage(page) {
    const btn = document.querySelector('.tabs button[data-page="' + page + '"]');
    if (btn && !btn.classList.contains("on")) btn.click();
  }
  // Spotlight: Rahmen genau über dem gemeinten Teil, Rest abgedunkelt. Folgt Scrollen und Größenänderung.
  let spotTarget = null;
  function placeSpot() {
    const s = $("tour-spot");
    if (!spotTarget) { Object.assign(s.style, {top: innerHeight / 2 + "px", left: innerWidth / 2 + "px", width: "0px", height: "0px"}); return; }
    const r = spotTarget.getBoundingClientRect(), pad = 6;
    Object.assign(s.style, {top: (r.top - pad) + "px", left: (r.left - pad) + "px", width: (r.width + 2 * pad) + "px", height: (r.height + 2 * pad) + "px"});
  }
  addEventListener("scroll", () => { if (!$("tour").hidden) placeSpot(); }, {passive: true, capture: true});
  addEventListener("resize", () => { if (!$("tour").hidden) placeSpot(); });
  function followSpot(ms) { const end = performance.now() + ms; const step = () => { placeSpot(); if (performance.now() < end) requestAnimationFrame(step); }; requestAnimationFrame(step); }

  function showTourStep(i) {
    if (tourPrevTarget) tourPrevTarget.classList.remove("tour-target");
    const step = TOUR[i];
    tourGotoPage(step.page);
    if (step.open) { const d = document.getElementById(step.open); if (d) d.open = true; }
    requestAnimationFrame(() => {
      const target = document.querySelector(step.target);
      tourPrevTarget = target || null;
      spotTarget = target || null;
      followSpot(700);   // während des sanften Scrollens mitwandern
      if (target) {
        target.classList.add("tour-target");
        target.scrollIntoView({behavior: "smooth", block: "center"});
        // Karte weicht nach oben aus, wenn das Ziel sonst darunter verschwinden würde
        setTimeout(() => {
          const r = target.getBoundingClientRect();
          $("tour").classList.toggle("top", r.top + r.height / 2 > innerHeight / 2);
        }, 260);
      }
      $("tour-progress").textContent = (i + 1) + " / " + TOUR.length;
      $("tour-title").textContent = step.title;
      $("tour-text").textContent = step.text;
      $("tour-next").textContent = i === TOUR.length - 1 ? "Fertig" : "Weiter";
    });
  }
  function endTour() {
    if (tourPrevTarget) tourPrevTarget.classList.remove("tour-target");
    tourPrevTarget = null;
    $("tour").hidden = true; $("tour-dim").hidden = true; $("tour-spot").hidden = true; spotTarget = null;
    try { localStorage.setItem(TOUR_KEY, "1"); } catch {}
  }
  function startTour() {
    tourIdx = 0; $("tour").hidden = false; $("tour-dim").hidden = false; $("tour-spot").hidden = false;
    showTourStep(tourIdx);
  }
  $("tour-next").onclick = () => { tourIdx++; if (tourIdx >= TOUR.length) endTour(); else showTourStep(tourIdx); };
  $("tour-skip").onclick = endTour;
  $("btn-replay-tour").onclick = () => { tourGotoPage("start"); startTour(); };
  function initTour() {
    let already = false;
    try { already = localStorage.getItem(TOUR_KEY) === "1"; } catch {}
    if (already) return;
    const main = document.querySelector("main");
    const kickoff = () => setTimeout(startTour, 350);
    if (main.classList.contains("ready")) kickoff();
    else {
      const mo = new MutationObserver(() => { if (main.classList.contains("ready")) { mo.disconnect(); kickoff(); } });
      mo.observe(main, {attributes: true, attributeFilter: ["class"]});
    }
  }

  // ---------- Verbindung ----------
  // ---------- Token-Erinnerung ----------
  // Rein informativ: schlägt nach einer Weile vor, den Zugriffs-Schlüssel aus
  // Sicherheitsgründen mal neu zu scannen. Rotiert nichts selbst – das kann nur der PC.
  function initTokenAgeNote() {
    if (client.mock) return;
    const days = window.SonCoreApi.tokenAgeDays?.();
    const note = $("token-age-note");
    if (days != null && days >= 30) {
      note.hidden = false;
      note.textContent = `Dieser Schlüssel ist seit ${days} Tagen aktiv. Aus Sicherheitsgründen hilft es, ihn gelegentlich neu zu scannen (am PC: Einstellungen → Verbindung einrichten → neuer Schlüssel).`;
    } else note.hidden = true;
  }

  function initQrScan() {
    let scanner = null;
    const feedback = $("scanner-feedback");
    const stop = () => { scanner?.stop(); scanner?.destroy(); scanner = null; $("scanner").hidden = true; };
    $("btn-scan").onclick = async () => {
      feedback.textContent = ""; $("scanner").hidden = false;
      try {
        const {default: QrScanner} = await import("./qr-scanner.min.js");
        if (!(await QrScanner.hasCamera())) throw new Error("Keine Kamera gefunden.");
        scanner = new QrScanner($("scanner-video"), result => {
          try { window.SonCoreApi.configure(result.data); stop(); location.reload(); }
          catch (error) { feedback.textContent = error.message; }
        }, {highlightScanRegion: true, highlightCodeOutline: true, preferredCamera: "environment"});
        await scanner.start();
      } catch (error) {
        feedback.textContent = error?.name === "NotAllowedError" ? "Kamerazugriff wurde verweigert. In den iPhone-Einstellungen für diese App erlauben." : (error?.message || "Kamera konnte nicht gestartet werden.");
      }
    };
    $("btn-scan-cancel").onclick = stop;
  }

  // ---------- Push-Hinweise: Docs/Push_Benachrichtigungen_2026-11-29.md im SonCore-Repo ----------
  function supportsPush() { return "Notification" in window && "serviceWorker" in navigator && "PushManager" in window; }
  function setPushUi(on, note) {
    $("push-mini").textContent = on ? "An" : "Aus";
    $("push-mini").className = "state state--" + (on ? "ok" : "idle");
    $("btn-push-enable").hidden = on;
    $("btn-push-disable").hidden = !on;
    $("btn-push-test").hidden = !on;
    if (note !== undefined) $("push-feedback").textContent = note;
  }
  async function enablePush(silent) {
    if (client.mock) { if (!silent) $("push-feedback").textContent = "Im Demo-Modus nicht verfügbar – erst mit dem PC verbinden."; return; }
    if (!supportsPush()) { if (!silent) $("push-feedback").textContent = "Dieser Browser unterstützt keine Hinweise. Auf dem iPhone: zuerst „Zum Home-Bildschirm hinzufügen“ (ab iOS 16.4), dann von dort aus aktivieren."; return; }
    try {
      if (!silent) {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") { $("push-feedback").textContent = "Ohne Erlaubnis kann SonWorks dir keine Hinweise schicken."; return; }
      } else if (Notification.permission !== "granted") return;
      const key = await client.pushKey();
      if (!key.publicKey) { if (!silent) $("push-feedback").textContent = key.status || "Host hat die Handy-Schnittstelle (noch) nicht für Hinweise eingerichtet."; return; }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: window.SonCoreApi.urlBase64ToUint8Array(key.publicKey)});
      const r = await client.pushSubscribe(sub.toJSON());
      if (r.ok) setPushUi(true, silent ? "" : "Hinweise sind an.");
      else { if (!silent) $("push-feedback").textContent = "⚠ " + r.error; setPushUi(false); }
    } catch (e) { if (!silent) $("push-feedback").textContent = "Hinweise konnten nicht eingerichtet werden: " + (e?.message || e); }
  }
  $("btn-push-enable").onclick = () => enablePush(false);
  $("btn-push-disable").onclick = async () => {
    if (!confirm("Hinweise wirklich ausschalten?")) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
    } catch {}
    try { await client.pushUnsubscribe(); } catch {}
    setPushUi(false, "Hinweise sind aus.");
  };
  $("btn-push-test").onclick = async () => {
    $("push-feedback").textContent = "Sende Testhinweis …";
    try { const r = await client.pushTest(); $("push-feedback").textContent = r.ok ? "Testhinweis gesendet." : "⚠ " + (r.error || "Fehlgeschlagen."); }
    catch { $("push-feedback").textContent = "⚠ PC nicht erreichbar."; }
  };
  // ---------- Frage nach Mitteilungen wie bei anderen Apps ----------
  // iOS erlaubt die Systemfrage nur nach einem Tippen: deshalb erst unsere Blase, „Erlauben“ löst dann die echte Frage aus.
  // „Später“ fragt nach 7 Tagen wieder; hat iOS „Nicht erlauben“ gespeichert, fragen wir nie wieder.
  const PUSH_LATER = "sonworks.pushPromptUntil";
  function offerPush() {
    let until = 0; try { until = Number(localStorage.getItem(PUSH_LATER) || 0); } catch {}
    if (Date.now() < until) return;
    const show = () => {
      if (!$("tour").hidden || !$("account-gate").hidden || $("conn").className.indexOf("conn--on") < 0) { setTimeout(show, 2000); return; }
      $("push-prompt").hidden = false;
    };
    setTimeout(show, 2500);
  }
  $("push-prompt-yes").onclick = async () => {
    $("push-prompt").hidden = true;
    await enablePush(false);
    if (Notification.permission === "granted") say("🔔 Hinweise sind an. Du bekommst Bescheid, wenn SonWorks dich braucht.", "sys");
    else say("Ohne Erlaubnis gibt es keine Hinweise. Einschalten geht später unter Einstellungen → Hinweise.", "sys");
  };
  $("push-prompt-later").onclick = () => {
    $("push-prompt").hidden = true;
    try { localStorage.setItem(PUSH_LATER, String(Date.now() + 7 * 24 * 3600 * 1000)); } catch {}
  };

  async function initPush() {
    if (client.mock || !supportsPush()) { setPushUi(false); return; }
    try {
      const reg = await navigator.serviceWorker.ready;
      const localSub = await reg.pushManager.getSubscription();
      // Nur die eigene, lokale Anmeldung dieses Geräts zählt für "An" – der Host kennt
      // immer nur die letzte Anmeldung insgesamt (ein Nutzer fürs MVP). Nach einer
      // Neuinstallation ist sie hier leer, auch wenn der Host noch "subscribed" sagt
      // (das war die alte, gelöschte Installation; ein Test ginge dann ins Leere).
      if (localSub) { setPushUi(true); return; }
      if (Notification.permission === "granted") await enablePush(true); // Berechtigung schon da (z.B. nach Host-Neustart/410) – still neu anmelden
      else { setPushUi(false); if (Notification.permission === "default") offerPush(); }
    } catch { setPushUi(false); }
  }

  // ---------- SonWorks-Konto: ohne Anmeldung keine Nutzung (wie am PC) ----------
  function showAccountGate(note) {
    let register = false;
    const gate = $("account-gate"); gate.hidden = false;
    const render = () => {
      $("gate-title").textContent = register ? "Konto erstellen" : "Bei SonWorks anmelden";
      $("gate-text").textContent = note || (register ? "Für SonWorks brauchst du ein kostenloses Konto. Deine Projekte bleiben auf deinem PC." : "Melde dich mit deinem SonWorks-Konto an – dasselbe wie am PC.");
      $("gate-name").hidden = !register; $("gate-repeat").hidden = !register;
      $("gate-submit").textContent = register ? "Konto erstellen" : "Anmelden";
      $("gate-toggle").textContent = register ? "Ich habe schon ein Konto – anmelden" : "Noch kein Konto? Jetzt erstellen";
      $("gate-error").textContent = "";
    };
    $("gate-toggle").onclick = () => { register = !register; note = null; render(); };
    $("gate-form").onsubmit = async e => {
      e.preventDefault();
      const email = $("gate-email").value.trim(), pw = $("gate-password").value;
      if (!email || !pw) { $("gate-error").textContent = "Bitte E-Mail und Passwort eingeben."; return; }
      if (register && pw !== $("gate-repeat").value) { $("gate-error").textContent = "Die Passwörter stimmen nicht überein."; return; }
      $("gate-submit").disabled = true; $("gate-error").textContent = register ? "Konto wird erstellt …" : "Anmeldung läuft …";
      const r = register ? await window.SonCoreApi.account.register(email, $("gate-name").value.trim(), pw) : await window.SonCoreApi.account.login(email, pw);
      $("gate-submit").disabled = false;
      if (r.ok) location.reload(); else $("gate-error").textContent = r.error;
    };
    render();
  }

  (async () => {
    const acc = window.SonCoreApi.account.current;
    if (!acc) { showAccountGate(); return; }
    $("account-name").textContent = acc.name + " · " + acc.email;
    $("btn-logout").onclick = () => { if (confirm("Vom SonWorks-Konto abmelden?")) { window.SonCoreApi.account.logout(); location.reload(); } };
    // „Meine PCs“: alle PCs des Kontos; gekoppelte (QR schon gescannt) kann man direkt wechseln.
    async function renderPcs() {
      let pcs;
      try { pcs = await window.SonCoreApi.listPcs(); } catch { return; }
      $("my-pcs").hidden = pcs.length === 0;
      $("pc-list").replaceChildren(...pcs.map(p => {
        const li = document.createElement("li"); li.className = "pc-row" + (p.active ? " pc-row--active" : "");
        const dot = document.createElement("span"); dot.className = "pc-dot" + (p.online ? " pc-dot--on" : "");
        const name = document.createElement("span"); name.className = "pc-name"; name.textContent = p.name + (p.online ? "" : " · offline");
        li.append(dot, name);
        if (p.active) { const b = document.createElement("span"); b.className = "state state--ok"; b.textContent = "aktiv"; li.append(b); }
        else if (p.paired) {
          const b = document.createElement("button"); b.type = "button"; b.className = "pc-switch"; b.textContent = "Wechseln";
          b.onclick = () => { if (window.SonCoreApi.selectPc(p.id)) location.reload(); };
          li.append(b);
        } else { const h = document.createElement("span"); h.className = "muted small"; h.textContent = "QR-Code an diesem PC scannen"; li.append(h); }
        return li;
      }));
    }
    $("connection-settings").addEventListener("toggle", () => { if ($("connection-settings").open) renderPcs(); });
    renderPcs();
    $("connection-settings").open = client.mock;
    $("btn-disconnect").hidden = !window.SonCoreApi.connected;
    $("connection-form").onsubmit = e => {
      e.preventDefault();
      try { window.SonCoreApi.configure($("connection-link").value); $("connection-link").value = ""; location.reload(); }
      catch (error) { $("connection-link").value = ""; $("connection-feedback").textContent = error.message; }
    };
    $("btn-disconnect").onclick = () => {
      if (!confirm("Gespeicherte PC-Verbindung hier löschen? Die App läuft danach im Demo-Modus, bis du neu verbindest.")) return;
      window.SonCoreApi.forget(); location.reload();
    };
    initQrScan(); setMode("start"); renderChat(); initTour(); initTokenAgeNote();
    try {
      for (const n of await client.fileSets()) {
        $("fileset").add(new Option(n, n));
        const li = document.createElement("li"); li.textContent = n; $("filesets").append(li);
      }
    } catch { say("⚠ Dateisätze nicht ladbar.", "sys", "warn"); }
    client.subscribe(() => poll());
    setInterval(poll, client.relay ? 2000 : 1500); poll();   // über den Server etwas seltener, um ihn zu schonen
    syncDesign(); setInterval(syncDesign, 10000);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then(() => initPush()).catch(() => setPushUi(false));
    else setPushUi(false);
  })();
})();
