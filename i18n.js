// Sprachumstellung Deutsch/Englisch für die SonWorks-Handy-App.
// Deutsch ist die Quellsprache: Jeder deutsche Text ist sein eigener Schlüssel.
// Ein MutationObserver übersetzt alles, was die App anzeigt (auch neue Statusmeldungen), und merkt sich den
// deutschen Ursprung, damit ein Wechsel zurück jederzeit live funktioniert.
// Nicht übersetzt werden eigene Nachrichten (.me), Eingabefelder, Diff/Code und alles mit data-no-i18n.
// Die Sprache steht im gemeinsamen Design (design.json am PC) und gilt damit für Handy und PC.
(function () {
  const EN = {
    // Konto-Sicherheit; Serverfehler bleiben übersetzbar, Nutzereingaben unverändert.
    "Konto und Sicherheit": "Account and security",
    "Passwort ändern": "Change password", "Konto löschen": "Delete account",
    "Andere Geräte werden danach abgemeldet. Dieses Handy bleibt angemeldet.": "Other devices will be signed out. This phone stays signed in.",
    "Bisheriges Passwort": "Current password", "Neues Passwort (mind. 10 Zeichen)": "New password (at least 10 characters)",
    "Neues Passwort wiederholen": "Repeat new password", "Passwort zur Bestätigung": "Password to confirm",
    "Dein Konto und alle Konto-Sitzungen werden dauerhaft gelöscht. Projektdateien auf deinem PC bleiben erhalten.": "Your account and all account sessions will be permanently deleted. Project files on your PC will be kept.",
    "Dein SonWorks-Konto dauerhaft löschen? Alle Konto-Sitzungen enden. Deine Projektdateien bleiben erhalten.": "Permanently delete your SonWorks account? All account sessions will end. Your project files will be kept.",
    "Passwort vergessen?": "Forgot password?", "Passwort zurücksetzen": "Reset password",
    "Bitte beim Administrator einen Rücksetz-Code anfordern. Er gilt eine Stunde und nur einmal.": "Ask the administrator for a reset code. It is valid for one hour and can only be used once.",
    "Rücksetz-Code, z. B. ABCDE-12345": "Reset code, e.g. ABCDE-12345", "Passwort setzen": "Set password", "Zur Anmeldung": "Back to sign in",
    "Das Passwort muss 10 bis 200 Zeichen lang sein.": "The password must contain 10 to 200 characters.",
    "Bitte das bisherige Passwort eingeben.": "Please enter your current password.",
    "Bitte zur Bestätigung dein Passwort eingeben.": "Please enter your password to confirm.",
    "Bitte E-Mail und Rücksetz-Code eingeben.": "Please enter your email and reset code.",
    "Anfrage läuft …": "Sending request …",
    "Passwort geändert. Andere Geräte wurden abgemeldet.": "Password changed. Other devices have been signed out.",
    "Passwort geändert. Bitte jetzt mit dem neuen Passwort anmelden.": "Password changed. Please sign in with your new password.",
    "Bitte erneut anmelden.": "Please sign in again.", "Ungültige Konto-Server-Adresse.": "Invalid account server address.",
    "Keine eindeutige Antwort vom Konto-Server. Die Änderung könnte erfolgt sein. Bitte den Kontostand prüfen, bevor du es erneut versuchst.": "No definite response from the account server. The change may have succeeded. Please check your account before trying again.",
    "Diese Konto-Funktion ist auf dem Server noch nicht verfügbar. Bitte nach dem Server-Update erneut versuchen.": "This account feature is not available on the server yet. Please try again after the server update.",
    "Die Konto-Anfrage konnte nicht abgeschlossen werden.": "The account request could not be completed.",
    "Das bisherige Passwort stimmt nicht.": "The current password is incorrect.",
    "Das Passwort stimmt nicht. Das Konto wurde nicht gelöscht.": "The password is incorrect. The account was not deleted.",
    "Der Code ist falsch oder abgelaufen.": "The code is incorrect or has expired.",
    "Zu viele Versuche. Bitte in einer Minute erneut probieren.": "Too many attempts. Please try again in one minute.",
    "Ungültige Anfrage.": "Invalid request.",
    // Rahmen, Seiten
    "DEIN KI-ARBEITSBEREICH": "YOUR AI WORKSPACE", "Überspringen": "Skip", "Aktueller Auftrag": "Current job", "Bereit": "Ready",
    "Noch kein Auftrag": "No job yet", "Tippe unten auf + und schreib, was SonWorks tun soll.": "Tap + below and write what SonWorks should do.",
    "Neuer Auftrag: Ausführung → Prüfung → deine Freigabe.": "New job: execution → review → your approval.",
    "Verlauf": "History", "Verlauf auf diesem Handy leeren": "Clear history on this phone", "Projekte": "Projects",
    "Dateisätze, die am PC eingerichtet sind:": "File sets set up on the PC:", "Einstellungen": "Settings", "Start": "Start", "Seiten": "Pages",
    "SonWorks läuft lokal auf deinem PC · diese App ist nur eine Fernbedienung": "SonWorks runs locally on your PC · this app is only a remote control",
    // Design
    "Ein Tipp setzt Farben, Mischung und Glas zusammen. Gilt für Handy und PC. Unten bei \"Deine zwei Farben\" geht's feiner.":
      "One tap sets colors, blend and glass together. Applies to phone and PC. Fine-tune below under \"Your two colors\".",
    "Deine zwei Farben": "Your two colors", "Farbe 1": "Color 1", "Farbe 2": "Color 2", "Vorlagen": "Presets", "Mischung": "Blend",
    "Wolken": "Clouds", "Einfarbig": "Single color", "Glas": "Glass", "Transparent": "Transparent", "Milchig": "Frosted", "Matt": "Matte",
    "Gilt für Handy und PC.": "Applies to phone and PC.", "Sprache": "Language",
    "Demo: nur auf diesem Handy gespeichert.": "Demo: saved on this phone only.", "Gespeichert · gilt für Handy und PC.": "Saved · applies to phone and PC.",
    "Auf dem Handy gespeichert; PC nicht erreichbar.": "Saved on the phone; PC unreachable.",
    "Aurora": "Aurora", "Sonnenuntergang": "Sunset", "Tiefsee": "Deep sea", "Lava": "Lava", "Minze": "Mint", "Holo Classic": "Holo Classic", "Mitternacht": "Midnight", "Mono": "Mono",
    // Verbindung, Konto
    "Verbindung zum PC": "Connection to PC",
    "Am PC unter Einstellungen → Verbindung einrichten den QR-Code anzeigen und hier scannen. Die Verbindung läuft über dein SonWorks-Konto, Tailscale ist nicht nötig.":
      "On the PC, open Settings → Connect phone, show the QR code and scan it here. The connection runs via your SonWorks account; Tailscale is not needed.",
    "Per QR-Code verbinden": "Connect via QR code", "Abbrechen": "Cancel", "Oder: persönlicher Verbindungslink": "Or: personal connection link",
    "Verbindung speichern": "Save connection", "Meine PCs": "My PCs", "Verbindung trennen": "Disconnect", "SonWorks-Konto:": "SonWorks account:",
    "Vom Konto abmelden": "Sign out of account", "SonWorks-Konto": "SonWorks account", "E-Mail": "Email", "Dein Name (wird angezeigt)": "Your name (shown to others)",
    "Passwort (mind. 10 Zeichen)": "Password (at least 10 characters)", "Passwort wiederholen": "Repeat password", "Anmelden": "Sign in",
    "Noch kein Konto? Jetzt erstellen": "No account yet? Create one now", "Ich habe schon ein Konto – anmelden": "I already have an account – sign in",
    "Konto erstellen": "Create account", "Bei SonWorks anmelden": "Sign in to SonWorks", "Für SonWorks brauchst du ein kostenloses Konto. Deine Projekte bleiben auf deinem PC.": "SonWorks needs a free account. Your projects stay on your PC.",
    "Melde dich mit deinem SonWorks-Konto an – dasselbe wie am PC.": "Sign in with your SonWorks account – the same as on the PC.",
    "Bitte E-Mail und Passwort eingeben.": "Please enter email and password.", "Die Passwörter stimmen nicht überein.": "The passwords do not match.",
    "Konto wird erstellt …": "Creating account …", "Anmeldung läuft …": "Signing in …", "QR-Code an diesem PC scannen": "Scan the QR code on this PC",
    "Gespeicherte PC-Verbindung hier löschen? Die App läuft danach im Demo-Modus, bis du neu verbindest.": "Delete the saved PC connection here? The app then runs in demo mode until you reconnect.",
    "Deine Anmeldung ist abgelaufen. Bitte erneut anmelden.": "Your sign-in has expired. Please sign in again.",
    "Der SonWorks-Konto-Server ist gerade nicht erreichbar. Bitte Internet prüfen.": "The SonWorks account server is currently unreachable. Please check your internet connection.",
    "Der Link ist ungültig oder konnte nicht gespeichert werden. Bitte den QR-Code am PC erneut scannen.": "The link is invalid or could not be saved. Please scan the QR code on the PC again.",
    "Kamerazugriff wurde verweigert. In den iPhone-Einstellungen für diese App erlauben.": "Camera access was denied. Allow it for this app in the iPhone settings.",
    "Kamera konnte nicht gestartet werden.": "The camera could not be started.",
    "verbunden · Server": "connected · server", "verbunden": "connected", "getrennt": "disconnected", "Schlüssel ungültig": "key invalid", "Demo": "Demo",
    "PC weiterhin nicht erreichbar. Falls derselbe Link in Safari funktioniert, hilft oft: iPhone einmal neu starten (iOS merkt sich fehlgeschlagene Verbindungsversuche installierter Apps zwischen).":
      "PC still unreachable. If the same link works in Safari, restarting the iPhone often helps (iOS caches failed connection attempts of installed apps).",
    // Hinweise
    "Hinweise": "Notifications", "Aus": "Off", "An": "On",
    "Bekommst du einen Hinweis aufs Handy, sobald ein Auftrag auf deine Freigabe wartet oder blockiert ist – auch wenn die App zu ist. Nur aus der installierten Version (Zum Home-Bildschirm hinzufügen), ab iOS 16.4.":
      "Get a notification on your phone as soon as a job awaits your approval or is blocked – even when the app is closed. Only from the installed version (Add to Home Screen), iOS 16.4 or later.",
    "Hinweise aktivieren": "Turn on notifications", "Hinweise deaktivieren": "Turn off notifications", "Hinweise testen": "Test notifications",
    "Mitteilungen erlauben?": "Allow notifications?", "Mitteilungen erlauben": "Allow notifications",
    "SonWorks sagt dir Bescheid, wenn ein Auftrag deine Freigabe braucht, eine Rückfrage hat oder hängt – auch wenn die App zu ist.":
      "SonWorks lets you know when a job needs your approval, has a question or is stuck – even when the app is closed.",
    "Später": "Later", "Erlauben": "Allow", "Im Demo-Modus nicht verfügbar – erst mit dem PC verbinden.": "Not available in demo mode – connect to the PC first.",
    "Dieser Browser unterstützt keine Hinweise. Auf dem iPhone: zuerst „Zum Home-Bildschirm hinzufügen“ (ab iOS 16.4), dann von dort aus aktivieren.":
      "This browser does not support notifications. On iPhone: first “Add to Home Screen” (iOS 16.4 or later), then turn them on from there.",
    "Ohne Erlaubnis kann SonWorks dir keine Hinweise schicken.": "Without permission SonWorks cannot send you notifications.",
    "Host hat die Handy-Schnittstelle (noch) nicht für Hinweise eingerichtet.": "The host has not (yet) set up the phone interface for notifications.",
    "Hinweise konnten nicht eingerichtet werden: ": "Notifications could not be set up: ", "Hinweise wirklich ausschalten?": "Really turn off notifications?",
    "Hinweise sind aus.": "Notifications are off.", "Fehlgeschlagen.": "Failed.",
    "🔔 Hinweise sind an. Du bekommst Bescheid, wenn SonWorks dich braucht.": "🔔 Notifications are on. You'll be notified when SonWorks needs you.",
    "Ohne Erlaubnis gibt es keine Hinweise. Einschalten geht später unter Einstellungen → Hinweise.": "Without permission there are no notifications. You can turn them on later under Settings → Notifications.",
    // Einführung
    "Einführung erneut anzeigen": "Show introduction again", "Einführung": "Introduction", "Weiter": "Next", "Fertig": "Done", "Auftrag schreiben": "Write a job",
    "Hier schreibst du, was SonWorks für dich tun soll – z. B. „Füge einen Highscore-Bonus hinzu“. Mit dem Pfeil schickst du es ab.":
      "Here you write what SonWorks should do for you – e.g. “Add a high-score bonus”. Send it with the arrow.",
    "✓ gibt das Ergebnis frei, ✎ fordert eine Korrektur an, ⏸/▶ pausiert bzw. setzt fort, ■ stoppt. Der bunte + Knopf startet einen neuen Auftrag.":
      "✓ approves the result, ✎ requests a correction, ⏸/▶ pauses or resumes, ■ stops. The colorful + button starts a new job.",
    "Dieser Knopf klappt seltenere Aktionen auf – z. B. einen abgeschlossenen Auftrag wieder aus dem Dashboard löschen.": "This button reveals less common actions – e.g. removing a finished job from the dashboard.",
    "Hier siehst du alles, was SonWorks bisher für dich gemacht hat.": "Here you see everything SonWorks has done for you so far.",
    "Die Dateisätze, die du am PC eingerichtet hast. Daraus wählst du, wenn du einen Auftrag startest.": "The file sets you set up on the PC. You pick from them when you start a job.",
    "Hier verbindest du die App einmalig mit deinem SonWorks-PC – per QR-Code scannen oder Link einfügen.": "Here you connect the app once to your SonWorks PC – by scanning the QR code or pasting the link.",
    "Aktiviere das, um einen Hinweis aufs Handy zu bekommen, sobald SonWorks deine Freigabe braucht – auch bei geschlossener App.": "Turn this on to get a notification as soon as SonWorks needs your approval – even with the app closed.",
    // Start-Seite, Steuerung, Chat
    "Chat": "Chat", "Fortschritt": "Progress", "Steuerung": "Controls", "Nachbessern": "Rework", "Pause": "Pause", "Fortsetzen": "Resume", "Freigeben": "Approve",
    "Stoppen": "Stop", "Neuer Auftrag": "New job", "Mehr": "More", "Auftrag aus dem Dashboard löschen": "Remove job from dashboard", "Löschen": "Delete",
    "Dateisatz": "File set", "Neuer Auftrag …": "New job …", "Nachricht an SonWorks": "Message to SonWorks", "Senden": "Send", "Verlauf durchsuchen …": "Search history …",
    "Verlauf auf diesem Handy leeren? (Am PC bleibt alles erhalten.)": "Clear history on this phone? (Everything stays on the PC.)",
    "Rückfrage: ": "Question: ", "Lösung oben wählen · ■ stoppen": "Choose a solution above · ■ stop", "+ neuer Auftrag": "+ new job", "Deine Antwort …": "Your answer …",
    "Warte, bis SonWorks fertig ist …": "Wait until SonWorks is done …", "Korrektur: SonWorks arbeitet das Ergebnis noch einmal nach.": "Correction: SonWorks reworks the result once more.",
    "Während SonWorks arbeitet, kannst du pausieren oder stoppen.": "While SonWorks is working you can pause or stop.",
    "Was soll nachgebessert werden?": "What should be reworked?", "SonWorks arbeitet …": "SonWorks is working …",
    "✓ freigeben · ✎ nachbessern · ■ stoppen": "✓ approve · ✎ rework · ■ stop", "▶ weiter · ■ stoppen": "▶ resume · ■ stop",
    "SonWorks arbeitet … ⏸ pausieren · ■ stoppen": "SonWorks is working … ⏸ pause · ■ stop",
    "Diesen abgeschlossenen Auftrag aus dem Dashboard löschen? Am PC/Discord bleibt alles erhalten.": "Remove this finished job from the dashboard? Everything stays on the PC/Discord.",
    "Auftrag wirklich stoppen?": "Really stop the job?", "Ergebnis freigeben und ins Projekt übernehmen?": "Approve the result and apply it to the project?",
    "⚠ Schlüssel ungültig – bitte neu verbinden.": "⚠ Key invalid – please reconnect.",
    "⚠ PC nicht erreichbar – wird gespeichert und automatisch nachgesendet, sobald wieder verbunden.": "⚠ PC unreachable – saved and sent automatically once reconnected.",
    "⚠ Der Auftrag hat sich seit dem Hinweis geändert – bitte in der App prüfen.": "⚠ The job has changed since the notification – please check in the app.",
    "⚠ Freigabe nicht mehr möglich – bitte Status prüfen.": "⚠ Approval no longer possible – please check the status.",
    "✓ Direkt aus der Benachrichtigung freigegeben.": "✓ Approved directly from the notification.", "⚠ PC nicht erreichbar.": "⚠ PC unreachable.",
    "⚠ Dateisätze nicht ladbar.": "⚠ File sets could not be loaded.", "HEUTE": "TODAY", "JETZT": "NOW",
    // Zustände (api.js) und Phasen
    "Vorbereitung": "Preparation", "Ausführung": "Execution", "Patch": "Patch", "Test": "Test", "Prüfung": "Review", "Freigabe": "Approval", "Übernahme": "Integration",
    "In Warteschlange": "Queued", "Bereite vor": "Preparing", "KI führt aus": "AI is executing", "Patch wird angewendet": "Applying patch", "Teste Ergebnis": "Testing result",
    "KI-Prüfer arbeitet": "AI reviewer working", "Wartet auf Antwort": "Awaiting answer", "Wartet auf Freigabe": "Awaiting approval", "Übernehme ins Projekt": "Applying to project",
    "Pausiert": "Paused", "Blockiert": "Blocked", "Ausführung ungewiss": "Execution uncertain", "Abgeschlossen": "Completed", "Fehlgeschlagen": "Failed", "Gestoppt": "Stopped",
    "Kein Auftrag aktiv.": "No active job.", "Kein Auftrag.": "No job.", "Jetzt nicht erlaubt.": "Not allowed right now.", "Es läuft bereits ein Auftrag.": "A job is already running.",
    "Im Demo-Modus nicht verfügbar.": "Not available in demo mode.", "Weiter.": "Resumed.",
    "Arbeitskopie wird angelegt …": "Creating work copy …", "KI erzeugt Patch …": "AI is creating a patch …", "Patch wird in die Arbeitskopie geschrieben …": "Writing patch into the work copy …",
    "Automatische Tests laufen …": "Automatic tests running …", "Separater KI-Prüfer bewertet das Ergebnis …": "Separate AI reviewer is evaluating the result …",
    "Ergebnis liegt zur Freigabe bereit.": "Result is ready for approval.", "Freigegeben, Übernahme läuft (mit Sicherung) …": "Approved, applying (with backup) …",
    "Fertig. (Demo: dein Projekt bleibt unverändert)": "Done. (Demo: your project stays unchanged)", "Freigegeben. Übernahme läuft …": "Approved. Applying …",
    "Freigabe-Kennung veraltet (ApprovalStatus: Void).": "Approval ID outdated (ApprovalStatus: Void).", "Oberfläche": "Interface",
    // Häufige Meldungen des PCs
    "Übernahme abgeschlossen.": "Integration completed.", "Abgebrochen.": "Cancelled.", "Abgebrochen": "Cancelled", "Auftrag angenommen.": "Job accepted.",
    "Freigegeben. Übernahme läuft.": "Approved. Integration running.", "Bearbeitung durch den Ausführer.": "Executor is working.",
    "Änderung erhalten, wird geprüft.": "Change received, being checked.", "KI-Prüfung. Kein Testbefehl: technisch ungetestet.": "AI review. No test command: technically untested.",
    "Prüfer: Empfohlen. Wartet auf deine Freigabe.": "Reviewer: recommended. Awaiting your approval.", "Prüfer verlangt Nachbesserung.": "Reviewer requests rework.",
    "Prüfer rät ab. Du entscheidest: nachbessern oder trotzdem zur Freigabe.": "Reviewer advises against it. You decide: rework or approve anyway.",
    "Ausgang des KI-Aufrufs unbekannt. Wird nicht automatisch wiederholt.": "Outcome of the AI call unknown. Not retried automatically.",
    "Ausführer lieferte kein verwendbares Ergebnis.": "The executor returned no usable result.", "Auftrag abgebrochen.": "Job cancelled.",
    "Wartet auf Freigabe. Ungeprüft und technisch ungetestet.": "Awaiting approval. Unreviewed and technically untested.",
    "Revision veraltet. Bitte Ansicht aktualisieren.": "Revision outdated. Please refresh the view.", "Es wartet keine Freigabe.": "No approval is pending.",
    "Bitte einen konkreten Auftrag in das Auftragsfeld eingeben.": "Please enter a concrete job in the job field.",
    "Vorbereitung wiederholen": "Retry preparation", "Erneut ausführen (kann doppelt abrechnen)": "Run again (may bill twice)", "Test erneut starten": "Restart test",
    "Nachbessern lassen": "Request rework", "Erneut zur Freigabe": "Back to approval", "Sicherungen zurückspielen": "Restore backups",
    "Als übernommen bestätigen": "Confirm as applied", "Zurückrollen bestätigen": "Confirm rollback", "Limit erhöhen": "Raise limit"
  };
  const PREFIXES = [["Rückfrage: ", "Question: "], ["Ausführer: ", "Executor: "], ["Prüfer: ", "Reviewer: "], ["Fortgesetzt: ", "Resumed: "],
    ["Dieser Schlüssel ist seit ", "This key has been active for "], ["Bitte einen Dateisatz wählen: ", "Please choose a file set: "],
    ["Hinweise konnten nicht eingerichtet werden: ", "Notifications could not be set up: "], ["Revision ", "Revision "], ["Dateisatz ", "File set "]];
  const SUFFIXES = [[" Tagen aktiv. Aus Sicherheitsgründen hilft es, ihn gelegentlich neu zu scannen (am PC: Einstellungen → Verbindung einrichten → neuer Schlüssel).",
    " days. For security it helps to rescan it occasionally (on the PC: Settings → Connect phone → new key)."],
    ["“ wartet auf Verbindung und wird automatisch gesendet.", "” is waiting for a connection and will be sent automatically."]];
  const SEPS = [" · ", " → ", " / "];

  let lang = "de";
  function piece(s) {
    if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
    for (const [de, en] of PREFIXES) if (s.startsWith(de)) return en + t(s.slice(de.length));
    for (const [de, en] of SUFFIXES) if (s.endsWith(de)) return s.slice(0, -de.length) + en;
    return s;
  }
  function t(s) {
    if (lang !== "en" || !s) return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/); const core = m[2];
    if (!core) return s;
    let out;
    if (Object.prototype.hasOwnProperty.call(EN, core)) out = EN[core];
    else {
      const sep = SEPS.find(x => core.includes(x));
      out = sep ? core.split(sep).map(p => t(p)).join(sep) : piece(core);
    }
    return m[1] + out + m[3];
  }

  // --- DOM: Ursprung merken, live übersetzen ---
  const textOrig = new WeakMap(), attrOrig = new WeakMap();
  const ATTRS = ["placeholder", "title", "aria-label"];
  const skip = el => !el || !!el.closest("textarea, input, pre, code, .me, [data-no-i18n], script, style");
  function doText(n) {
    if (skip(n.parentElement)) return;
    const cur = n.nodeValue; let rec = textOrig.get(n);
    if (!rec || cur !== rec.applied) rec = {src: cur};
    // data-en am Element erzwingt eine Übersetzung (z. B. "Verlauf" = Farbverlauf statt Chatverlauf)
    const forced = n.parentElement && n.parentElement.dataset.en;
    rec.applied = forced !== undefined && rec.src.trim() ? (lang === "en" ? forced : rec.src) : t(rec.src);
    textOrig.set(n, rec);
    if (rec.applied !== cur) n.nodeValue = rec.applied;
  }
  function doAttrs(el) {
    if (el.closest("script, style, [data-no-i18n]")) return;
    let map = attrOrig.get(el); if (!map) { map = {}; attrOrig.set(el, map); }
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const cur = el.getAttribute(a); let rec = map[a];
      if (!rec || cur !== rec.applied) rec = {src: cur};
      rec.applied = t(rec.src); map[a] = rec;
      if (rec.applied !== cur) el.setAttribute(a, rec.applied);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) doAttrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  const obs = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === "characterData") doText(m.target);
      else if (m.type === "attributes") doAttrs(m.target);
      else m.addedNodes.forEach(walk);
    }
  });
  function start() {
    walk(document.body);
    obs.observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS});
  }

  // Rückfragen/Hinweise des Browsers ebenfalls übersetzen
  const origConfirm = window.confirm.bind(window), origAlert = window.alert.bind(window);
  window.confirm = msg => origConfirm(t(String(msg)));
  window.alert = msg => origAlert(t(String(msg)));

  function set(next) {
    next = next === "en" ? "en" : "de";
    if (next === lang) return false;
    lang = next;
    document.documentElement.lang = lang;
    localStorage.setItem("soncore.lang", lang);
    if (document.body) walk(document.body);
    return true;
  }
  lang = localStorage.getItem("soncore.lang") === "en" ? "en" : "de";
  document.documentElement.lang = lang;
  window.SonI18n = {t, set, get lang() { return lang; }, locale: () => lang === "en" ? "en-GB" : "de-DE"};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
