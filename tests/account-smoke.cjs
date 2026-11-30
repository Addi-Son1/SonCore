// Existing Node + Chrome only. Isolated profile, local static server, mocked account HTTP.
// No real account, relay or provider requests. Run: node tests/account-smoke.cjs
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const http = require('node:http'), {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'reports', 'account');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'SonWorks-AccountTest-'));
const delay = ms => new Promise(r => setTimeout(r, ms));
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0]));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.webmanifest':'application/manifest+json'};
  try { res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream'); res.end(fs.readFileSync(file)); }
  catch { res.writeHead(404); res.end(); }
});
let child, socket, seq = 0, passed = 0; const pending = new Map();
function call(method, params = {}, sessionId) {
  const id = ++seq;
  return new Promise((resolve, reject) => { pending.set(id, {resolve, reject}); socket.send(JSON.stringify({id, method, params, sessionId})); });
}
function check(ok, label) { if (!ok) throw Error(label); console.log('PASS ' + label); passed++; }
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + server.address().port;
  child = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile], {stdio:'ignore', windowsHide:true});
  for (let i=0; i<100 && !fs.existsSync(path.join(profile,'DevToolsActivePort')); i++) await delay(100);
  const port = fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];
  const version = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json();
  socket = new WebSocket(version.webSocketDebuggerUrl); await new Promise((r,j) => {socket.onopen=r;socket.onerror=j;});
  socket.onmessage = e => {const m=JSON.parse(e.data), p=pending.get(m.id); if(p) {pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}};
  const {targetId} = await call('Target.createTarget',{url:'about:blank'});
  const {sessionId:s} = await call('Target.attachToTarget',{targetId,flatten:true});
  const evaluate = async expression => {const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s); if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value;};
  await call('Page.enable',{},s);
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true},s);
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
    localStorage.setItem('sonworks.onboarding.v1','1');
    if (!localStorage.getItem('test.initialized')) {
      localStorage.setItem('test.initialized','1');
      localStorage.setItem('sonworks.account',JSON.stringify({token:'test-session',name:'Test',email:'test@example.invalid'}));
    }
    window.testCalls=[]; window.testStatus=204; window.testError='Das bisherige Passwort stimmt nicht.';
    window.testConfirm=true; window.confirm=()=>window.testConfirm;
    const realFetch=window.fetch.bind(window);
    window.fetch=async (url,options={})=>{
      const u=new URL(url,location.href);
      if(u.origin===location.origin) return realFetch(url,options);
      if(u.pathname==='/api/devices') return new Response('[]',{status:200});
      if(['/api/account/password','/api/account/delete','/api/password/reset'].includes(u.pathname)) {
        testCalls.push({path:u.pathname,body:JSON.parse(options.body),auth:options.headers.Authorization||null});
        if(window.testReject) throw Error('mock network lost');
        await new Promise(r=>setTimeout(r,50));
        return new Response(testStatus===204?null:JSON.stringify({error:testError}),{status:testStatus});
      }
      throw Error('External request blocked by test');
    };`},s);
  await call('Page.navigate',{url:origin},s);
  for(let n=0;n<80;n++){if(await evaluate('!!window.SonCoreApi && !!document.getElementById("password-form").onsubmit'))break;await delay(100);}
  await evaluate(`document.getElementById('splash-skip')?.click(); document.getElementById('tour').hidden=true; document.getElementById('tour-dim').hidden=true; document.getElementById('tour-spot').hidden=true; document.querySelector('[data-page="settings"]').click(); document.getElementById('account-security').open=true;`);
  const fill = (values) => evaluate(`Object.entries(${JSON.stringify(values)}).forEach(([id,v])=>document.getElementById(id).value=v)`);
  const submit = id => evaluate(`document.getElementById('${id}').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))`);
  const ready = async id => {for(let n=0;n<40;n++){if(await evaluate(`!document.getElementById('${id}').dataset.busy`))return;await delay(50);}throw Error('Request timeout');};
  await fill({'password-old':'old-test-secret','password-new':'short','password-repeat':'short'}); await submit('password-form');
  check(await evaluate('testCalls.length===0'),'short password rejected without request');
  await fill({'password-new':'new-test-secret','password-repeat':'different-test-secret'}); await submit('password-form');
  check(await evaluate('testCalls.length===0'),'password mismatch rejected without request');
  await fill({'password-repeat':'new-test-secret'}); await submit('password-form'); await submit('password-form'); await ready('password-form');
  check(await evaluate(`testCalls.length===1 && testCalls[0].path==='/api/account/password' && testCalls[0].body.oldPassword==='old-test-secret' && testCalls[0].body.newPassword==='new-test-secret' && testCalls[0].auth==='Bearer test-session'`),'password endpoint contract and duplicate-submit lock');
  check(await evaluate(`document.getElementById('password-feedback').textContent==='Passwort geändert. Andere Geräte wurden abgemeldet.' && !document.getElementById('password-new').value && SonCoreApi.account.current.token==='test-session'`),'204 empty-body success, secret clearing, current session retained');
  await evaluate(`testStatus=403`); await fill({'password-old':'wrong-test-secret','password-new':'new-test-secret','password-repeat':'new-test-secret'}); await submit('password-form'); await ready('password-form');
  check(await evaluate(`document.getElementById('password-feedback').textContent==='Das bisherige Passwort stimmt nicht.' && !document.getElementById('password-old').value`),'wrong-password feedback without sign-out');
  await evaluate(`SonI18n.set('en')`); await delay(50);
  check(await evaluate(`document.getElementById('password-feedback').textContent==='The current password is incorrect.' && document.getElementById('password-new').placeholder==='New password (at least 10 characters)'`),'English server errors and input placeholders');
  await evaluate(`testStatus=404`); await fill({'password-old':'old-test-secret','password-new':'new-test-secret','password-repeat':'new-test-secret'}); await submit('password-form'); await ready('password-form'); await delay(30);
  check(await evaluate(`document.getElementById('password-feedback').textContent.includes('not available on the server yet')`),'old server 404 explains deployment requirement');
  await evaluate(`testReject=true`); await fill({'password-old':'old-test-secret','password-new':'new-test-secret','password-repeat':'new-test-secret'}); await submit('password-form'); await ready('password-form'); await delay(30);
  check(await evaluate(`testCalls.length===4 && document.getElementById('password-feedback').textContent.includes('may have succeeded')`),'uncertain response is not retried or reported as success');
  await evaluate(`testReject=false; testConfirm=false`); await fill({'delete-password':'old-test-secret'}); await submit('delete-form');
  check(await evaluate(`testCalls.length===4 && !document.getElementById('delete-password').value && !!SonCoreApi.account.current`),'cancel deletion sends nothing and clears password');
  await evaluate(`testConfirm=true; testStatus=403; testError='Das Passwort stimmt nicht. Das Konto wurde nicht gelöscht.'`); await fill({'delete-password':'wrong-test-secret'}); await submit('delete-form'); await ready('delete-form'); await delay(30);
  check(await evaluate(`!!SonCoreApi.account.current && document.getElementById('delete-feedback').textContent.includes('was not deleted')`),'failed deletion preserves session');
  await evaluate(`SonI18n.set('de')`); await delay(30);
  check(await evaluate(`document.getElementById('delete-feedback').textContent==='Das Passwort stimmt nicht. Das Konto wurde nicht gelöscht.'`),'live switch back to German');
  fs.mkdirSync(out,{recursive:true});
  for(const lang of ['de','en']) {
    await evaluate(`SonI18n.set('${lang}'); document.querySelector('.tabs [data-page="settings"]').click(); document.getElementById('account-security').scrollIntoView()`); await delay(60);
    check(await evaluate(`!document.getElementById('page-settings').hidden && document.getElementById('tour').hidden && document.getElementById('password-form').getBoundingClientRect().top>=0`),lang+' account settings are visible for screenshot');
    check(await evaluate('document.documentElement.scrollWidth<=innerWidth'),lang+' settings have no horizontal overflow');
    fs.writeFileSync(path.join(out,'security-'+lang+'.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'},s)).data,'base64'));
  }
  await evaluate(`testStatus=204`); await fill({'delete-password':'old-test-secret'}); await submit('delete-form'); await delay(500);
  check(await evaluate(`!SonCoreApi.account.current && !document.getElementById('account-gate').hidden`),'successful deletion uses existing logout and shows sign-in after reload');
  await evaluate(`document.getElementById('gate-forgot').click()`);
  check(await evaluate(`document.getElementById('gate-form').hidden && !document.getElementById('reset-form').hidden`),'forgot password opens separate reset form');
  await fill({'reset-email':'test@example.invalid','reset-code':'TEST1-TEST2','reset-password':'new-test-secret','reset-repeat':'new-test-secret'});
  await evaluate(`testStatus=403; testError='Der Code ist falsch oder abgelaufen.'`); await submit('reset-form'); await ready('reset-form'); await delay(30);
  check(await evaluate(`testCalls[0].path==='/api/password/reset' && testCalls[0].auth===null && testCalls[0].body.code==='TEST1-TEST2' && !document.getElementById('reset-code').value && !document.getElementById('reset-password').value`),'reset is unauthenticated, exact contract, bad code clears secrets');
  for(const lang of ['de','en']) {
    await evaluate(`SonI18n.set('${lang}')`); await delay(60);
    fs.writeFileSync(path.join(out,'reset-'+lang+'.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'},s)).data,'base64'));
    check(await evaluate(`document.getElementById('reset-form').getBoundingClientRect().bottom<=innerHeight`),lang+' reset form fits phone viewport');
  }
  await evaluate(`testStatus=204`); await fill({'reset-code':'TEST1-TEST2','reset-password':'new-test-secret','reset-repeat':'new-test-secret'}); await submit('reset-form'); await ready('reset-form'); await delay(30);
  check(await evaluate(`document.getElementById('reset-form').hidden && !document.getElementById('gate-form').hidden && document.getElementById('gate-error').textContent.includes('Password changed.') && !SonCoreApi.account.current`),'successful reset returns to sign-in without creating a session');
  const stored = await evaluate(`JSON.stringify({...localStorage})`);
  check(!stored.includes('test-secret') && !stored.includes('TEST1-TEST2'),'no passwords or reset codes persisted');
  check(await evaluate(`(async()=>{const before=testCalls.length; const r=await SonCoreApi.account.changePassword('old-test-secret','new-test-secret'); return r.status===401 && testCalls.length===before;})()`),'authenticated mutation without session sends nothing');
  await evaluate(`localStorage.setItem('sonworks.account',JSON.stringify({token:'test-session',name:'Test',email:'test@example.invalid'})); testStatus=401;`);
  check(await evaluate(`(async()=>{const r=await SonCoreApi.account.changePassword('old-test-secret','new-test-secret'); return r.status===401 && !SonCoreApi.account.current;})()`),'expired server session is cleared on 401');
  await evaluate(`document.getElementById('gate-forgot').click()`); await fill({'reset-password':'new-test-secret','reset-code':'TEST1-TEST2'});
  await evaluate(`document.getElementById('reset-back').click()`);
  check(await evaluate(`document.getElementById('reset-form').hidden && !document.getElementById('reset-code').value && !document.getElementById('reset-password').value`),'leaving reset form clears secrets without request');
  console.log('ACCOUNT_SMOKE_OK '+passed+'/'+passed);
  await call('Browser.close');
})().catch(e => {console.error(e.stack);process.exitCode=1;}).finally(async () => {
  socket?.close(); child?.kill(); server.close();
  // This known, freshly created Temp folder belongs solely to this test.
  await delay(400); try {fs.rmSync(profile,{recursive:true,force:true});} catch {console.log('Own Chrome profile could not be removed: '+profile);}
});
