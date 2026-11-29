// Schnittstelle zwischen App und SonCore-Host.
//
// Herkunft der Zustände/Farben: Desktop-Oberfläche "SonCore.Ui" (Avalonia, Holo-V3),
// Kern "SonCore.Core" (Abschnitt B) und Laufzeit "SonCore.Runtime" (Abschnitt C/D).
// JobState (wörtlich aus Job.cs):
//   Queued, Preparing, Executing, ApplyingPatch, Testing, Reviewing,
//   AwaitingAnswer, AwaitingApproval, Integrating,
//   Paused, Blocked, ExecutionUncertain, Completed, Failed, Cancelled
// ApprovalStatus: Open, Consumed, Void – eine Freigabe gilt nur für genau
// diesen Auftrag + diese Revision, doppelte/veraltete Klicks sind wirkungslos.
//
// Heutiger Fernzugriff läuft über Discord (SonCoreBot: /soncore status|start|pause|stop,
// Freigabe-Knopf, inzwischen mit Diff-Datei und Logo). Diese App ist der geplante
// Ersatz/die Ergänzung dafür und spricht denselben Vertrag per HTTP, sobald der Host
// ihn anbietet:
//   GET  /api/status   -> {jobId, state, revision, fileSet, detail, diff?}
//   GET  /api/filesets -> ["name", ...]
//   POST /api/command  {action, fileSet?, jobId?, revision?}
// Ohne SONCORE_HOST läuft eine lokale Demo-Simulation (Mock), klar als "Demo" markiert.
(function () {
  const STEPS = ["Vorbereitung", "Ausführung", "Patch", "Test", "Prüfung", "Freigabe", "Übernahme"];
  // JobState -> {label, tone, step(Index der aktuellen Phase, -2 = kein Fortschrittsbalken), erlaubte Aktionen}
  const STATES = {
    Idle:               {label: "Bereit",                 tone: "idle", step: -1, can: []},
    Queued:             {label: "In Warteschlange",        tone: "wait", step: 0,  can: ["stop"]},
    Preparing:          {label: "Bereite vor",             tone: "run",  step: 0,  can: ["pause", "stop"]},
    Executing:          {label: "KI führt aus",            tone: "run",  step: 1,  can: ["pause", "stop"]},
    ApplyingPatch:      {label: "Patch wird angewendet",   tone: "run",  step: 2,  can: ["stop"]},
    Testing:            {label: "Teste Ergebnis",          tone: "run",  step: 3,  can: ["pause", "stop"]},
    Reviewing:          {label: "KI-Prüfer arbeitet",      tone: "run",  step: 4,  can: ["pause", "stop"]},
    AwaitingAnswer:      {label: "Wartet auf Antwort",      tone: "wait", step: -2, can: ["stop"]},
    AwaitingApproval:    {label: "Wartet auf Freigabe",     tone: "wait", step: 5,  can: ["approve", "correct", "stop"]},
    Integrating:         {label: "Übernehme ins Projekt",   tone: "run",  step: 6,  can: ["stop"]},
    Paused:             {label: "Pausiert",                tone: "wait", step: -2, can: ["resume", "stop"]},
    Blocked:            {label: "Blockiert",               tone: "bad",  step: -2, can: ["stop"]},
    ExecutionUncertain: {label: "Ausführung ungewiss",      tone: "bad",  step: -2, can: ["stop"]},
    Completed:          {label: "Abgeschlossen",            tone: "ok",   step: 7,  can: []},
    Failed:             {label: "Fehlgeschlagen",           tone: "bad",  step: -2, can: []},
    Cancelled:          {label: "Gestoppt",                 tone: "idle", step: -2, can: []}
  };

  const MOCK_DIFF = `--- a/src/game.js
+++ b/src/game.js
@@ -12,3 +12,4 @@
 function reward(player) {
-  player.bottles += 1;
+  player.bottles += 2;
+  player.xp += 5;
 }`;

  function createMock() {
    const sets = ["Spiel-Logik", "Oberfläche", "Server-API"];
    let job = null, timer = null, listeners = [];
    const order = ["Preparing", "Executing", "ApplyingPatch", "Testing", "Reviewing", "AwaitingApproval", "Integrating", "Completed"];
    const emit = () => listeners.forEach(f => f());
    const snapshot = () => job ? {...job} : {state: "Idle", detail: "Kein Auftrag aktiv.", jobId: null, revision: 0};
    function enter(state, detail) {
      job.state = state; job.detail = detail; job.revision++;
      if (state === "AwaitingApproval") job.diff = MOCK_DIFF; else if (state !== "Idle") job.diff = job.diff || null;
      emit();
    }
    function schedule() {
      clearTimeout(timer);
      if (!job || !order.includes(job.state) || job.state === "Completed") return;
      timer = setTimeout(() => {
        const next = order[order.indexOf(job.state) + 1];
        enter(next, {
          Executing: "KI erzeugt Patch …", ApplyingPatch: "Patch wird in die Arbeitskopie geschrieben …",
          Testing: "Automatische Tests laufen …", Reviewing: "Separater KI-Prüfer bewertet das Ergebnis …",
          AwaitingApproval: "Ergebnis liegt zur Freigabe bereit.",
          Integrating: "Freigegeben, Übernahme läuft (mit Sicherung) …",
          Completed: "Fertig. (Demo: dein Projekt bleibt unverändert)"
        }[next]);
        schedule();
      }, 1900);
    }
    return {
      mock: true,
      async fileSets() { return sets; },
      async status() { return snapshot(); },
      async command(c) {
        if (c.action === "start") {
          if (job && !["Completed", "Cancelled", "Failed"].includes(job.state)) return {ok: false, error: "Es läuft bereits ein Auftrag."};
          job = {jobId: "J-" + String(Math.floor(Math.random() * 9000) + 1000), fileSet: c.fileSet, revision: 0, state: "Preparing", diff: null};
          enter("Preparing", "Arbeitskopie wird angelegt …"); schedule(); return {ok: true};
        }
        if (!job) return {ok: false, error: "Kein Auftrag."};
        // Freigabe/Korrektur/Stopp gelten nur für genau diesen Auftrag + diese Revision
        if (c.jobId !== job.jobId || c.revision !== job.revision) return {ok: false, error: "Veraltete Anfrage ignoriert (ApprovalStatus: Void)."};
        if (!STATES[job.state].can.includes(c.action)) return {ok: false, error: "Jetzt nicht erlaubt."};
        if (c.action === "approve") { enter("Integrating", "Freigegeben. Übernahme läuft …"); schedule(); }
        if (c.action === "correct") { enter("Executing", "Korrektur angefordert, KI arbeitet erneut …"); schedule(); }
        if (c.action === "pause") { job.resumeTo = job.state; clearTimeout(timer); enter("Paused", "Pause greift am Ende des Schritts."); }
        if (c.action === "resume") { enter(job.resumeTo || "Executing", "Weiter."); schedule(); }
        if (c.action === "stop") { clearTimeout(timer); enter("Cancelled", "Vom Handy gestoppt."); }
        return {ok: true};
      },
      subscribe(f) { listeners.push(f); }
    };
  }

  function createHttp(base, token) {
    const h = {"Content-Type": "application/json", ...(token ? {Authorization: "Bearer " + token} : {})};
    const j = async (p, o) => { const r = await fetch(base + p, {headers: h, ...o}); if (!r.ok) throw new Error(r.status); return r.json(); };
    return {
      mock: false,
      fileSets: () => j("/api/filesets"),
      status: () => j("/api/status"),
      command: (c) => j("/api/command", {method: "POST", body: JSON.stringify(c)}),
      subscribe() {}
    };
  }

  const p = new URLSearchParams(location.search);
  const host = p.get("host") || localStorage.getItem("soncore.host");
  const token = p.get("token") || localStorage.getItem("soncore.token");
  if (p.get("host")) { localStorage.setItem("soncore.host", host); if (token) localStorage.setItem("soncore.token", token); history.replaceState(null, "", location.pathname); }
  window.SonCoreApi = {STEPS, STATES, client: host ? createHttp(host, token) : createMock()};
})();
