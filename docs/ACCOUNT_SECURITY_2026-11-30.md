# Konto-Funktionen – lokaler Entwicklungsstand

Branch `codex/konto`, Basis `main` bei `24579a0` (enthält `claude/sprache`). Nicht veröffentlicht, kein Server-Deployment.

## Oberfläche und Verträge

- Einstellungen → Konto und Sicherheit: Passwort ändern, Passwortbestätigung vor dauerhafter Kontolöschung. Browserbestätigung für Löschen; bei Erfolg derselbe lokale Logout wie bisher.
- Anmeldung → Passwort vergessen?: Administrator-Code, E-Mail, neues Passwort mit Wiederholung. Nach Erfolg zurück zur Anmeldung, keine automatische Sitzung.
- `POST /api/account/password` mit `{oldPassword,newPassword}`, Bearer-Kontositzung; eigene Sitzung bleibt erhalten.
- `POST /api/account/delete` mit `{password}`, Bearer-Kontositzung.
- `POST /api/password/reset` mit `{email,code,newPassword}`, ohne Bearer-Sitzung.
- Erfolg ausschließlich HTTP 204, ohne JSON-Body. Abgestimmt mit `src/SonWorks.Account/AccountApi.cs` im Windows-Projekt. Bei 404 verständlicher Hinweis auf fehlendes Server-Update.
- Deutsch und Englisch inklusive Serverfehler; Eingaben bleiben unverändert. Keine Passwörter/Codes in Storage, URL oder Protokoll. Formularsperre verhindert doppelte Mutationen; keine automatische Wiederholung bei ungewisser Antwort. Eingabefelder nach Anfrage leeren. 401 entfernt die abgelaufene Kontositzung.
- Service-Worker-Cache `sonworks-v21-account-security`, `account-ui.js` in Offline-Dateiliste.

## Nachweise und Grenzen

`node tests/account-smoke.cjs` nutzt vorhandenes Chrome headless, ein eigenes Temp-Profil und einen lokalen statischen Server. Alle Konto-/Relay-Netzanfragen werden abgefangen; ausschließlich erfundene Testdaten (`example.invalid`). Kein Live-Konto oder produktiver Host.

Ergebnis: `reports/account/smoke.log`; vier DE/EN-Sichtprüfungen unter `reports/account/`. Das Skript prüft reale DOM-Formulare mit simulierten HTTP-Antworten, nicht den produktiven Konto-Server.

Noch nötig nach ausdrücklicher Freigabe: neuen Konto-Dienst bereitstellen, Handy-Branch prüfen/mergen/veröffentlichen, echter Durchlauf am iPhone. SSH/Server/Firewall wurden nicht angefasst. Die vorhandene lokale Abmeldung behält wie bisher PC-Kopplungen; es werden keine Projektdateien gelöscht.

Abgeschlossene Prüfung: ACCOUNT_SMOKE_OK **25/25**; JavaScript-Syntaxprüfungen und git diff --check ohne Fehler.
