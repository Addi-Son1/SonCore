(() => {
  const {STEPS, STATES, client} = window.SonCoreApi;
  const $ = id => document.getElementById(id);
  let cur = {state: "Idle", jobId: null, revision: 0}, last = "";

  // Logo-Intro: einmal pro Tab/Session, nicht bei jedem Tastendruck; respektiert reduzierte Bewegung
  (function splash() {
    const splashEl = $("splash"), main = document.querySelector("main"), header = document.querySelector("header");
    const already = sessionStorage.getItem("soncore.splashShown");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish = () => {
      sessionStorage.setItem("soncore.splashShown", "1");
      splashEl.classList.add("hide");
      main.classList.add("ready"); header.style.opacity = 1;
      setTimeout(() => splashEl.remove(), 550);
    };
    if (already || reduced) { splashEl.remove(); main.classList.add("ready"); return; }
    header.style.opacity = 0;
    const v = $("splash-video");
    v.addEventListener("ended", finish);
    v.play().catch(finish); // Autoplay blockiert? Dann sofort weiter.
    $("splash-skip").onclick = finish;
    setTimeout(finish, 6000); // Sicherheitsnetz, falls das Video hängt
  })();

  const log = msg => {
    const li = document.createElement("li"), t = new Date().toLocaleTimeString("de-DE", {hour: "2-digit", minute: "2-digit", second: "2-digit"});
    const time = document.createElement("time"); time.textContent = t;
    li.append(time, document.createTextNode(msg)); $("log").prepend(li);
    while ($("log").children.length > 50) $("log").lastChild.remove();
  };

  function renderDiff(diff) {
    const el = $("diff");
    if (!diff) { el.classList.remove("show"); el.textContent = ""; return; }
    el.innerHTML = diff.split("\n").map(l => {
      const cls = l.startsWith("+") && !l.startsWith("+++") ? "add" : l.startsWith("-") && !l.startsWith("---") ? "del" : "";
      const span = document.createElement("span"); span.className = cls; span.textContent = l + "\n";
      return span.outerHTML;
    }).join("");
    el.classList.add("show");
  }

  function render(s) {
    cur = s;
    const def = STATES[s.state] || STATES.Idle;
    $("state").textContent = def.label;
    $("state").className = "state state--" + def.tone;
    $("detail").textContent = s.detail || "";
    $("job-title").textContent = s.title || (s.jobId ? "Aktueller Auftrag" : "Starte deinen ersten Auftrag");
    $("mode-note").textContent = (client.mock ? "DEMO · KI SIMULIERT · " : "LOKALER HOST · ") + "Projektdateien ändern sich erst nach deiner Freigabe";
    $("job-id").textContent = s.jobId || "–";
    const stepIdx = def.step >= 0 ? def.step : (s.resumeTo && STATES[s.resumeTo] ? STATES[s.resumeTo].step : -1);
    $("bar-fill").style.width = (s.state === "Completed" ? 100 : Math.max(0, stepIdx) / STEPS.length * 100) + "%";
    $("steps").innerHTML = "";
    STEPS.forEach((n, i) => {
      const li = document.createElement("li"); li.textContent = n;
      if (def.step > i || s.state === "Completed") li.className = "done"; else if (def.step === i) li.className = "cur";
      $("steps").append(li);
    });
    renderDiff(s.diff);
    const busy = !["Idle", "Completed", "Cancelled", "Failed"].includes(s.state);
    $("btn-start").disabled = busy; $("fileset").disabled = busy; $("instruction").disabled = busy;
    for (const a of ["approve", "correct", "pause", "resume", "stop"]) $("btn-" + a).disabled = !def.can.includes(a);
    $("btn-resume").style.display = def.can.includes("resume") ? "" : "none";
    $("btn-pause").style.display = def.can.includes("resume") ? "none" : "";
    document.getElementById("actions").classList.toggle("has-approval", def.can.includes("correct"));
    if (s.state + "|" + s.revision !== last) { last = s.state + "|" + s.revision; if (s.state !== "Idle") log(def.label + (s.detail ? " – " + s.detail : "")); }
  }

  function setConn(kind) {
    const c = $("conn"); c.className = "conn conn--" + kind;
    c.textContent = {demo: "Demo", on: "Verbunden", off: "Getrennt", auth: "Token ungültig"}[kind];
  }

  async function poll() {
    try { render(await client.status()); setConn(client.mock ? "demo" : "on"); }
    catch (e) { setConn(String(e.message) === "401" ? "auth" : "off"); }
  }

  async function send(action) {
    if (action === "stop" && !confirm("Auftrag wirklich stoppen?")) return;
    if (action === "approve" && !confirm("Ergebnis freigeben und ins Projekt übernehmen?")) return;
    const payload = {action, jobId: cur.jobId, revision: cur.revision, fileSet: $("fileset").value};
    if (action === "start") {
      payload.instruction = $("instruction").value.trim();
      if (!payload.instruction) { log("⚠ Bitte einen Auftragstext eingeben."); return; }
    }
    if (action === "correct") {
      payload.instruction = $("correction").value.trim();
      if (!payload.instruction) { log("⚠ Bitte beschreiben, was korrigiert werden soll."); return; }
    }
    if (action === "approve") payload.approvalId = cur.approvalId;
    try {
      const r = await client.command(payload);
      if (!r.ok) log("⚠ " + r.error);
      else if (action === "start") $("instruction").value = "";
      else if (action === "correct") $("correction").value = "";
    } catch (e) { log(String(e.message) === "401" ? "⚠ Token ungültig oder abgelaufen." : "⚠ Host nicht erreichbar."); }
    poll();
  }

  // QR-Scan: lädt die Kamera-Bibliothek erst bei Bedarf (nicht bei jedem Öffnen der App),
  // liest denselben persönlichen Verbindungslink, den man sonst per Hand einfügt, und
  // übergibt ihn an dieselbe Prüfung/Speicherung wie das Formular (configure()).
  function initQrScan() {
    let scanner = null;
    const feedback = $("scanner-feedback");
    const stop = () => { scanner?.stop(); scanner?.destroy(); scanner = null; $("scanner").hidden = true; };
    $("btn-scan").onclick = async () => {
      feedback.textContent = "";
      $("scanner").hidden = false;
      try {
        const {default: QrScanner} = await import("./qr-scanner.min.js");
        if (!(await QrScanner.hasCamera())) throw new Error("Keine Kamera gefunden.");
        scanner = new QrScanner($("scanner-video"), result => {
          try {
            window.SonCoreApi.configure(result.data);
            stop();
            location.reload();
          } catch (error) { feedback.textContent = error.message; }
        }, {highlightScanRegion: true, highlightCodeOutline: true, preferredCamera: "environment"});
        await scanner.start();
      } catch (error) {
        feedback.textContent = error?.name === "NotAllowedError"
          ? "Kamerazugriff wurde verweigert. In den iPhone-Einstellungen für diese App erlauben."
          : (error?.message || "Kamera konnte nicht gestartet werden.");
      }
    };
    $("btn-scan-cancel").onclick = stop;
  }

  function initHoloToggle() {
    const saved = localStorage.getItem("soncore.holo");
    const on = saved !== "off";
    $("holo-toggle").checked = on;
    document.body.classList.toggle("holo", on);
    $("holo-toggle").onchange = e => {
      document.body.classList.toggle("holo", e.target.checked);
      localStorage.setItem("soncore.holo", e.target.checked ? "on" : "off");
    };
  }

  (async () => {
    initHoloToggle();
    $("connection-settings").open = client.mock;
    $("btn-disconnect").hidden = !window.SonCoreApi.connected;
    $("connection-form").onsubmit = e => {
      e.preventDefault();
      try {
        window.SonCoreApi.configure($("connection-link").value);
        $("connection-link").value = "";
        location.reload();
      } catch (error) {
        $("connection-link").value = "";
        $("connection-feedback").textContent = error.message;
      }
    };
    $("btn-disconnect").onclick = () => {
      if (!confirm("Gespeicherte PC-Verbindung hier löschen? Die App läuft danach wieder im Demo-Modus, bis du einen neuen Link einfügst.")) return;
      window.SonCoreApi.forget();
      location.reload();
    };
    initQrScan();
    try { for (const n of await client.fileSets()) $("fileset").add(new Option(n, n)); } catch { log("⚠ Dateisätze nicht ladbar."); }
    $("btn-start").onclick = () => send("start");
    for (const a of ["approve", "correct", "pause", "resume", "stop"]) $("btn-" + a).onclick = () => send(a);
    client.subscribe(() => poll());
    setInterval(poll, 1500); poll();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  })();
})();
