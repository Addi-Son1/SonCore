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

  // ---------- Vermittlung über den SonWorks-Konto-Server (ohne Tailscale), Ende-zu-Ende verschlüsselt ----------
  // Gleiche Rechnung wie am PC (RelayCrypto.cs): HKDF-SHA256(Handy-Token, salt "sonworks-relay-v1", info PC-ID) -> AES-256-GCM.
  const DEFAULT_ACCT = "https://static.121.73.119.168.clients.your-server.de";
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function relayKey(phoneToken, pcId) {
    const base = await crypto.subtle.importKey("raw", enc.encode(phoneToken), "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({name: "HKDF", hash: "SHA-256", salt: enc.encode("sonworks-relay-v1"), info: enc.encode(pcId)},
      base, {name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]);
  }
  async function seal(key, plainBytes, iv) {
    iv = iv || crypto.getRandomValues(new Uint8Array(12));
    const c = await crypto.subtle.encrypt({name: "AES-GCM", iv}, key, plainBytes);
    return JSON.stringify({n: b64(iv), c: b64(c)});
  }
  async function open(key, envelope) {
    try { const e = JSON.parse(envelope); return new Uint8Array(await crypto.subtle.decrypt({name: "AES-GCM", iv: unb64(e.n)}, key, unb64(e.c))); }
    catch { return null; }
  }

  function createRelay(acct, accountToken, pcId, phoneToken, fallback) {
    const keyPromise = relayKey(phoneToken, pcId);
    async function call(method, path, body) {
      const key = await keyPromise;
      const plain = {method, path, body: body === undefined ? null : b64(enc.encode(JSON.stringify(body))), t: Math.floor(Date.now() / 1000)};
      let r;
      try { r = await fetch(acct + "/api/relay/" + encodeURIComponent(pcId), {method: "POST", headers: {"Content-Type": "application/json", Authorization: "Bearer " + accountToken}, body: await seal(key, enc.encode(JSON.stringify(plain)))}); }
      catch { throw new Error("offline"); }
      if (r.status === 401) { localStorage.removeItem("sonworks.account"); throw new Error("account"); }   // Konto-Anmeldung abgelaufen
      if (r.status === 404) throw new Error("pc-offline");
      if (r.status === 429) throw new Error("busy");                 // kurz zu viele Anfragen: kein „getrennt“, einfach später erneut
      if (!r.ok) throw new Error(r.status);
      const opened = await open(key, await r.text());
      if (!opened) throw new Error("401");                      // Antwort nicht lesbar: Handy-Schlüssel passt nicht mehr
      const reply = JSON.parse(dec.decode(opened));
      if (reply.status === 401) throw new Error("401");
      if (reply.status < 200 || reply.status >= 300) throw new Error(reply.status);
      return reply.body ? JSON.parse(dec.decode(unb64(reply.body))) : null;
    }
    // Server nicht erreichbar und Tailscale-Adresse bekannt: Direktweg versuchen.
    const j = async (method, path, body) => {
      try { return await call(method, path, body); }
      catch (e) { if (fallback && e.message === "offline") return fallback.raw(method, path, body); throw e; }
    };
    return {
      mock: false, relay: true,
      fileSets: () => j("GET", "/api/filesets"),
      status: () => j("GET", "/api/status"),
      command: c => j("POST", "/api/command", c),
      design: () => j("GET", "/api/design"),
      saveDesign: d => j("POST", "/api/design", d),
      pushKey: () => j("GET", "/api/push/key"),
      pushSubscribe: sub => j("POST", "/api/push/subscribe", sub),
      pushUnsubscribe: () => j("POST", "/api/push/unsubscribe", {}),
      pushTest: () => j("POST", "/api/push/test", {}),
      subscribe() {}
    };
  }

  // ---------- SonWorks-Konto am Handy (Pflicht, wie am PC) ----------
  function loadAccount() { try { return JSON.parse(localStorage.getItem("sonworks.account") || "null"); } catch { return null; } }
  async function accountAuth(path, body) {
    const acct = localStorage.getItem("sonworks.acct") || DEFAULT_ACCT;
    let r;
    try { r = await fetch(acct + path, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}); }
    catch { return {ok: false, error: "Der SonWorks-Konto-Server ist gerade nicht erreichbar. Bitte Internet prüfen."}; }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return {ok: false, error: data.error || ("Fehler " + r.status)};
    localStorage.setItem("sonworks.account", JSON.stringify({token: data.token, name: data.name, email: data.email}));
    return {ok: true};
  }
  // Mutations are never retried: a lost response can mean the change succeeded.
  async function accountMutation(path, body, authenticated) {
    const session = loadAccount();
    if (authenticated && !session?.token) return {ok: false, status: 401, error: "Bitte erneut anmelden."};
    const acct = validAcct(localStorage.getItem("sonworks.acct") || DEFAULT_ACCT);
    if (!acct) return {ok: false, error: "Ungültige Konto-Server-Adresse."};
    let r;
    try {
      r = await fetch(acct + path, {method: "POST", redirect: "error", cache: "no-store",
        signal: AbortSignal.timeout(20000), headers: {"Content-Type": "application/json",
          ...(authenticated ? {Authorization: "Bearer " + session.token} : {})}, body: JSON.stringify(body)});
    } catch { return {ok: false, error: "Keine eindeutige Antwort vom Konto-Server. Die Änderung könnte erfolgt sein. Bitte den Kontostand prüfen, bevor du es erneut versuchst."}; }
    if (r.status === 204) return {ok: true}; // Empty body is the server contract.
    if (r.status === 404) return {ok: false, status: 404, error: "Diese Konto-Funktion ist auf dem Server noch nicht verfügbar. Bitte nach dem Server-Update erneut versuchen."};
    if (r.status === 401 && authenticated) account.logout();
    const data = await r.json().catch(() => ({}));
    return {ok: false, status: r.status, error: data.error || (r.status === 401 ? "Bitte erneut anmelden." : "Die Konto-Anfrage konnte nicht abgeschlossen werden.")};
  }
  const account = {
    get current() { return loadAccount(); },
    login: (email, password) => accountAuth("/api/login", {email, password}),
    register: (email, name, password) => accountAuth("/api/register", {email, name, password}),
    logout() { localStorage.removeItem("sonworks.account"); },
    changePassword: (oldPassword, newPassword) => accountMutation("/api/account/password", {oldPassword, newPassword}, true),
    deleteAccount: password => accountMutation("/api/account/delete", {password}, true),
    resetPassword: (email, code, newPassword) => accountMutation("/api/password/reset", {email, code, newPassword}, false)
  };

  // ---------- Verbindungsdaten aus dem QR-Link (#host=…&token=…&relay=…&acct=…) ----------
  // Das Fragment geht nie an einen Server; danach lebt alles nur in localStorage dieses Geräts.
  const validHost = h => { try { const u = new URL(h); return u.protocol === "https:" && u.hostname.endsWith(".ts.net") && !u.username && !u.password && u.pathname === "/" && !u.search && !u.hash ? u.origin : null; } catch { return null; } };
  const validAcct = a => { try { const u = new URL(a); return (u.protocol === "https:" || (u.protocol === "http:" && u.hostname === "127.0.0.1")) && !u.username && !u.password && !u.search && !u.hash ? u.origin : null; } catch { return null; } };
  function store(params) {
    const secret = params.get("token");
    const host = params.get("host") ? validHost(params.get("host")) : null;
    const relay = params.get("relay"), acct = params.get("acct") ? validAcct(params.get("acct")) : null;
    const relayOk = relay && /^[A-Za-z0-9_-]{1,64}$/.test(relay) && acct;
    if (!secret || !/^[A-Za-z0-9_-]{40,128}$/.test(secret) || (!host && !relayOk) || (params.get("host") && !host)) return false;
    localStorage.setItem("soncore.token", secret);
    if (host) localStorage.setItem("soncore.host", host); else localStorage.removeItem("soncore.host");
    if (relayOk) {
      localStorage.setItem("sonworks.relay", relay); localStorage.setItem("sonworks.acct", acct);
      const pcs = loadPcs(); pcs[relay] = {token: secret, host: host || null}; savePcs(pcs);   // gekoppelte PCs merken
    }
    else { localStorage.removeItem("sonworks.relay"); }
    // Wann dieser Schlüssel zuletzt neu gescannt/eingefügt wurde – für die Erinnerung, ihn
    // gelegentlich zu erneuern. Pro PC getrennt, damit ein Wechsel zwischen PCs nicht
    // fälschlich wie ein frischer Schlüssel für alle aussieht.
    localStorage.setItem("soncore.tokenSetAt." + (relayOk ? relay : "direct"), String(Date.now()));
    return true;
  }
  function tokenAgeDays() {
    const key = "soncore.tokenSetAt." + (localStorage.getItem("sonworks.relay") || "direct");
    const t = +localStorage.getItem(key);
    return t ? Math.floor((Date.now() - t) / 86400000) : null;
  }
  // Gekoppelte PCs (je PC ein eigener Handy-Schlüssel aus dessen QR-Code): {pcId: {token, host}}
  function loadPcs() { try { return JSON.parse(localStorage.getItem("sonworks.pcs") || "{}"); } catch { return {}; } }
  function savePcs(p) { localStorage.setItem("sonworks.pcs", JSON.stringify(p)); }
  // Ältere Installationen: aktuellen PC einmalig in die Liste übernehmen.
  if (localStorage.getItem("sonworks.relay") && localStorage.getItem("soncore.token") && !loadPcs()[localStorage.getItem("sonworks.relay")]) {
    const p = loadPcs(); p[localStorage.getItem("sonworks.relay")] = {token: localStorage.getItem("soncore.token"), host: localStorage.getItem("soncore.host")}; savePcs(p);
  }
  /** PCs des Kontos vom Server (Name, online) plus „gekoppelt“ (QR schon gescannt) und „aktiv“. */
  async function listPcs() {
    const acc = loadAccount(); if (!acc) return [];
    const acct = localStorage.getItem("sonworks.acct") || DEFAULT_ACCT;
    const r = await fetch(acct + "/api/relay/pcs", {headers: {Authorization: "Bearer " + acc.token}});
    if (!r.ok) throw new Error(r.status);
    const paired = loadPcs(), active = localStorage.getItem("sonworks.relay");
    return (await r.json()).map(p => ({id: p.deviceId, name: p.deviceName, online: p.online, paired: !!paired[p.deviceId], active: p.deviceId === active}));
  }
  /** Zu einem gekoppelten PC wechseln (danach neu laden). */
  function selectPc(id) {
    const p = loadPcs()[id]; if (!p) return false;
    localStorage.setItem("sonworks.relay", id); localStorage.setItem("soncore.token", p.token);
    if (p.host) localStorage.setItem("soncore.host", p.host); else localStorage.removeItem("soncore.host");
    return true;
  }
  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(location.search);
  if (hashParams.get("token")) { store(hashParams); history.replaceState(null, "", location.pathname); }
  else if (queryParams.get("token")) { store(queryParams); history.replaceState(null, "", location.pathname); }

  function configure(link) {
    let ok = false;
    try { const url = new URL(link.trim()); ok = url.origin === location.origin && url.pathname === location.pathname && store(new URLSearchParams(url.hash.slice(1))); } catch { ok = false; }
    if (!ok) throw new Error("Der Link ist ungültig oder konnte nicht gespeichert werden. Bitte den QR-Code am PC erneut scannen.");
  }
  function forget() {
    for (const k of ["soncore.host", "soncore.token", "sonworks.relay"]) localStorage.removeItem(k);
  }

  const host = localStorage.getItem("soncore.host")?.replace(/\/+$/, "");
  const token = localStorage.getItem("soncore.token");
  const relayPc = localStorage.getItem("sonworks.relay");
  const relayAcct = localStorage.getItem("sonworks.acct") || DEFAULT_ACCT;
  const acc = loadAccount();
  let client;
  if (relayPc && token && acc) {
    const direct = host ? createHttp(host, token) : null;
    if (direct) direct.raw = (method, path, body) => fetch(host + path, {method, headers: {"Content-Type": "application/json", Authorization: "Bearer " + token}, body: body === undefined ? undefined : JSON.stringify(body)})
      .then(r => { if (r.status === 401) throw new Error("401"); if (!r.ok) throw new Error(r.status); return r.json(); });
    client = createRelay(relayAcct, acc.token, relayPc, token, direct);
  } else client = host ? createHttp(host, token) : createMock();

  window.SonCoreApi = {STEPS, STATES, configure, forget, urlBase64ToUint8Array, account, listPcs, selectPc, tokenAgeDays, connected: !!(host || relayPc), client,
    _test: {relayKey, seal, open}};
})();
