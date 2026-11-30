// Account forms use the existing account session and sign-out path. No passwords are stored.
(function () {
  const $ = id => document.getElementById(id), account = window.SonCoreApi.account;
  const clearSecrets = form => form.querySelectorAll('input[type="password"], #reset-code').forEach(x => { x.value = ""; });
  const validPassword = value => value.length >= 10 && value.length <= 200;
  function checkNew(password, repeated, feedback) {
    if (!validPassword(password)) { feedback.textContent = "Das Passwort muss 10 bis 200 Zeichen lang sein."; return false; }
    if (password !== repeated) { feedback.textContent = "Die Passwörter stimmen nicht überein."; return false; }
    return true;
  }
  // A lock per form prevents duplicate mutations, including while the response is pending.
  async function submit(form, feedback, request, success) {
    if (form.dataset.busy) return;
    form.dataset.busy = "1";
    const buttons = [...form.querySelectorAll("button")]; buttons.forEach(b => { b.disabled = true; });
    feedback.textContent = "Anfrage läuft …";
    try {
      const r = await request();
      if (r.ok) success();
      else { feedback.textContent = r.error; if (r.status === 401) location.reload(); }
    } catch { feedback.textContent = "Die Konto-Anfrage konnte nicht abgeschlossen werden."; }
    finally { clearSecrets(form); delete form.dataset.busy; buttons.forEach(b => { b.disabled = false; }); }
  }
  $("password-form").onsubmit = e => {
    e.preventDefault(); const form = e.currentTarget, feedback = $("password-feedback");
    if (form.dataset.busy || !checkNew($("password-new").value, $("password-repeat").value, feedback)) return;
    if (!$("password-old").value) { feedback.textContent = "Bitte das bisherige Passwort eingeben."; return; }
    submit(form, feedback, () => account.changePassword($("password-old").value, $("password-new").value),
      () => { feedback.textContent = "Passwort geändert. Andere Geräte wurden abgemeldet."; });
  };
  $("delete-form").onsubmit = e => {
    e.preventDefault(); const form = e.currentTarget, feedback = $("delete-feedback");
    if (form.dataset.busy) return;
    if (!$("delete-password").value) { feedback.textContent = "Bitte zur Bestätigung dein Passwort eingeben."; return; }
    if (!confirm("Dein SonWorks-Konto dauerhaft löschen? Alle Konto-Sitzungen enden. Deine Projektdateien bleiben erhalten.")) { clearSecrets(form); return; }
    submit(form, feedback, () => account.deleteAccount($("delete-password").value), () => { account.logout(); location.reload(); });
  };
  $("gate-forgot").onclick = () => {
    clearSecrets($("gate-form")); $("reset-email").value = $("gate-email").value;
    $("gate-form").hidden = true; $("reset-form").hidden = false; $("reset-feedback").textContent = ""; $("reset-email").focus();
  };
  function backToLogin() {
    clearSecrets($("reset-form")); $("reset-form").hidden = true; $("gate-form").hidden = false;
    $("gate-email").value = $("reset-email").value; $("gate-password").focus();
  }
  $("reset-back").onclick = backToLogin;
  $("reset-form").onsubmit = e => {
    e.preventDefault(); const form = e.currentTarget, feedback = $("reset-feedback");
    if (form.dataset.busy || !checkNew($("reset-password").value, $("reset-repeat").value, feedback)) return;
    const email = $("reset-email").value.trim(), code = $("reset-code").value.trim();
    if (!email || !code) { feedback.textContent = "Bitte E-Mail und Rücksetz-Code eingeben."; return; }
    submit(form, feedback, () => account.resetPassword(email, code, $("reset-password").value), () => {
      account.logout(); backToLogin();
      $("gate-error").textContent = "Passwort geändert. Bitte jetzt mit dem neuen Passwort anmelden.";
    });
  };
})();
