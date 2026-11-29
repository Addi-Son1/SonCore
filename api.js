// Schnittstelle zwischen App und SonCore-Host.
//
// Herkunft der Zustände/Farben: Desktop-Oberfläche "SonCore.Ui" (Avalonia, Holo-V3),
// Kern "SonCore.Core" (Abschnitt B) und Laufzeit "SonCore.Runtime" (Abschnitt C/D).
// JobState (wörtlich aus Job.cs):
//   Queued, Preparing, Executing, ApplyingPatch, Testing, Reviewing,
//   AwaitingAnswer, AwaitingApproval, Integrating,
//   Paused, Blocked, ExecutionUncertain, Completed, Failed, Cancelled
// ApprovalStatus: Open, Consumed, Void – eine Freigabe gilt nur für genau
// diesen Auftrag + diese Revision + approvalId, doppelte/veraltete Klicks
// sind wirkungslos.
//
// Fernzugriff läuft heute über Discord (SonCoreBot: /soncore status|start|pause|stop,
// Freigabe-Knopf, Diff-Datei und Logo). SonCore.Host bekommt zusätzlich einen lokalen
// HTTP-Endpunkt (nur 127.0.0.1, per Einstellung ein-/ausschaltbar), den diese App über
// das Tailscale-Tailnet des Nutzers anspricht (`tailscale serve --bg <port>` macht der
// Nutzer selbst, damit es https bleibt – sonst Mixed-Content-Block, weil diese Seite
// selbst auf https läuft). Vertrag, abgestimmt mit dem SonCore-Host-Chat:
//   GET  /api/status   -> {jobId, state, revision, fileSet, detail, diff, approvalId, resumeTo}
//        diff ist auf 1 MiB gedeckelt, sonst null + Hinweis in detail
//   GET  /api/filesets -> ["name", ...]
//   POST /api/command  {action, fileSet?, instruction?, jobId?, revision?, approvalId?}
//        start/correct brauchen "instruction" (Pflicht, wie /soncore-Auftrag in Discord)
//        approve braucht zusätzlich die approvalId aus /api/status
// Auth: Authorization: Bearer <token> (Token liegt nur in localStorage auf dem Handy,
// nie in der URL – siehe unten). Ohne/falsches Token -> 401 ohne Inhalt.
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
    AwaitingAnswer:      {label: "Wartet auf Antwort",      tone: "wait", step: -2, can: ["answer", "stop"]},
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
    let job = null, timer = null, listeners = [], approvalSeq = 0;
    const order = ["Preparing", "Executing", "ApplyingPatch", "Testing", "Reviewing", "AwaitingApproval", "Integrating", "Completed"];
    const emit = () => listeners.forEach(f => f());
    const snapshot = () => job ? {...job} : {state: "Idle", detail: "Kein Auftrag aktiv.", jobId: null, revision: 0, approvalId: null};
    function enter(state, detail) {
      job.state = state; job.detail = detail; job.revision++;
      if (state === "AwaitingApproval") { job.diff = MOCK_DIFF; job.approvalId = "A-" + (++approvalSeq); }
      else if (state === "Integrating") job.approvalId = null; // ApprovalStatus: Consumed
      else if (state !== "Idle") job.diff = job.diff || null;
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
          if (!c.instruction || !c.instruction.trim()) return {ok: false, error: "Auftragstext fehlt."};
          job = {jobId: "J-" + String(Math.floor(Math.random() * 9000) + 1000), fileSet: c.fileSet, revision: 0, state: "Preparing", diff: null, approvalId: null};
          enter("Preparing", "Arbeitskopie wird angelegt …"); schedule(); return {ok: true};
        }
        if (!job) return {ok: false, error: "Kein Auftrag."};
        // Freigabe/Korrektur/Stopp gelten nur für genau diesen Auftrag + diese Revision
        if (c.jobId !== job.jobId || c.revision !== job.revision) return {ok: false, error: "Veraltete Anfrage ignoriert (ApprovalStatus: Void)."};
        if (!STATES[job.state].can.includes(c.action)) return {ok: false, error: "Jetzt nicht erlaubt."};
        if (c.action === "approve") {
          if (c.approvalId !== job.approvalId) return {ok: false, error: "Freigabe-Kennung veraltet (ApprovalStatus: Void)."};
          enter("Integrating", "Freigegeben. Übernahme läuft …"); schedule();
        }
        if (c.action === "correct") {
          if (!c.instruction || !c.instruction.trim()) return {ok: false, error: "Korrektur-Text fehlt."};
          enter("Executing", "Korrektur angefordert, KI arbeitet erneut …"); schedule();
        }
        if (c.action === "pause") { job.resumeTo = job.state; clearTimeout(timer); enter("Paused", "Pause greift am Ende des Schritts."); }
        if (c.action === "resume") { enter(job.resumeTo || "Executing", "Weiter."); schedule(); }
        if (c.action === "stop") { clearTimeout(timer); enter("Cancelled", "Vom Handy gestoppt."); }
        return {ok: true};
      },
      async design() { return JSON.parse(localStorage.getItem("soncore.design") || "null"); },
      async saveDesign(d) { localStorage.setItem("soncore.design", JSON.stringify(d)); return {ok: true}; },
      // Push-Hinweise gibt es nur mit echtem Host; im Demo-Modus klar als nicht verfügbar markiert.
      async pushKey() { return {publicKey: null, subscribed: false, status: "Im Demo-Modus nicht verfügbar."}; },
      async pushSubscribe() { return {ok: false, error: "Im Demo-Modus nicht verfügbar."}; },
      async pushUnsubscribe() { return {ok: true}; },
      async pushTest() { return {ok: false, error: "Im Demo-Modus nicht verfügbar."}; },
      subscribe(f) { listeners.push(f); }
    };
  }

  function createHttp(base, token) {
    const h = {"Content-Type": "application/json", ...(token ? {Authorization: "Bearer " + token} : {})};
    const j = async (p, o) => { const r = await fetch(base + p, {headers: h, ...o}); if (r.status === 401) throw new Error("401"); if (!r.ok) throw new Error(r.status); return r.json(); };
    return {
      mock: false,
      fileSets: () => j("/api/filesets"),
      status: () => j("/api/status"),
      command: (c) => j("/api/command", {method: "POST", body: JSON.stringify(c)}),
      // Design (Farben/Mischung/Glas) liegt beim Host und gilt so für Handy und PC gleich.
      design: () => j("/api/design"),
      saveDesign: (d) => j("/api/design", {method: "POST", body: JSON.stringify(d)}),
      // Push-Hinweise: Vertrag siehe Docs/Push_Benachrichtigungen_2026-11-29.md im SonCore-Repo.
      pushKey: () => j("/api/push/key"),
      pushSubscribe: (sub) => j("/api/push/subscribe", {method: "POST", body: JSON.stringify(sub)}),
      pushUnsubscribe: () => j("/api/push/unsubscribe", {method: "POST"}),
      pushTest: () => j("/api/push/test", {method: "POST"}),
      subscribe() {}
    };
  }

  // Wandelt den base64url-kodierten VAPID-Schlüssel vom Host in das Uint8Array um,
  // das pushManager.subscribe() als applicationServerKey erwartet.
  function urlBase64ToUint8Array(base64url) {
    const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
    const base64 = (base64url + pad).replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(base64);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  // host/token kommen bevorzugt aus dem URL-Fragment (#host=...&token=...), das nie an
  // einen Server geschickt und separat von der Browser-Historie der Adresszeile
  // behandelt wird; ?host=/?token= bleibt als Fallback (ältere Links), wird aber sofort
  // aus der sichtbaren Adresse entfernt. Danach lebt beides nur noch in localStorage.
  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(location.search);
  const incomingHost = hashParams.get("host") || queryParams.get("host");
  const incomingToken = hashParams.get("token") || queryParams.get("token");
  if (incomingHost) {
    localStorage.setItem("soncore.host", incomingHost);
    if (incomingToken) localStorage.setItem("soncore.token", incomingToken);
    history.replaceState(null, "", location.pathname);
  }
  const host = localStorage.getItem("soncore.host")?.replace(/\/+$/, "");
  const token = localStorage.getItem("soncore.token");
  function configure(link) {
    let url, target;
    try {
      url = new URL(link.trim());
      const params = new URLSearchParams(url.hash.slice(1));
      target = new URL(params.get("host"));
      const secret = params.get("token");
      if (url.origin !== location.origin || url.pathname !== location.pathname || target.protocol !== "https:" ||
          !target.hostname.endsWith(".ts.net") || target.username || target.password || target.search || target.hash ||
          target.pathname !== "/" || !secret || !/^[A-Za-z0-9_-]{40,128}$/.test(secret)) throw new Error();
      // Write the token first; the app must not choose HTTP mode before both exist.
      localStorage.setItem("soncore.token", secret);
      localStorage.setItem("soncore.host", target.origin);
    } catch {
      throw new Error("Der Link ist ungültig oder konnte nicht gespeichert werden. Bitte den vollständigen persönlichen SonCore-Link einfügen.");
    }
  }
  function forget() {
    localStorage.removeItem("soncore.host");
    localStorage.removeItem("soncore.token");
  }
  window.SonCoreApi = {STEPS, STATES, configure, forget, urlBase64ToUint8Array, connected: !!host, client: host ? createHttp(host, token) : createMock()};
})();

