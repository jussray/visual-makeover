import { captureBinding, matchesBinding } from "./result-binding.js";
const $ = s => document.querySelector(s);
const RECOVERY_BOOLEAN_KEYS = [
  'directCapabilitySufficient',
  'browserOnlyInteractionRequired',
  'operaConnectorAvailable',
  'operaLiveSessionExposed',
  'alternateAuthenticatedBridgeAvailable',
  'alternateAuthenticatedBridgeLive',
  'genericBrowserAvailable',
  'genericBrowserSufficient'
];
const state = {
  session: null,
  grant: null,
  signals: null,
  plan: null,
  receipts: [],
  runtimeEvidence: null,
  browserRoute: null,
  captureIds: [],
  analysisEvidence: [],
  promptOsHandoff: null,
  resultBinding: null,
  lastResult: null
};
const NOTICE_VERSION = '2026-10-07.v2';

async function api(path, options = {}) {
  const headers = { 'content-type': 'application/json', ...(options.headers || {}) };
  if (state.session) headers.authorization = `Bearer ${state.session}`;
  if (state.grant?.token) headers['x-browser-grant'] = state.grant.token;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json();
  if (!res.ok) {
    const error = new Error(data.error || `Request failed: ${res.status}`);
    error.data = data;
    error.status = res.status;
    throw error;
  }
  return data;
}

function addReceipt(r) {
  if (!r) return;
  state.receipts.unshift(r);
  $('#receipts').innerHTML = state.receipts.slice(0, 8).map(x => `<div class="receipt"><time>${new Date(x.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</time><div><b>${escapeHtml(x.event)}</b><br><span>${escapeHtml(x.origin || x.url || '')}</span></div></div>`).join('');
}

async function ensureSession() {
  if (state.session) return;
  const data = await api('/api/auth/session', { method: 'POST', body: '{}' });
  if (state.grant) { markResultStale(); state.grant = null; }
  state.session = data.token;
  $('#studioChat').hidden = false;
  $('#identityCheck').textContent = '✓';
  addReceipt(data.receipt);
}

function selectedScopes() {
  return [...document.querySelectorAll('#notice input[type=checkbox]:checked')].map(x => x.value);
}

function selectedProviders() {
  const scopes = selectedScopes();
  return scopes.includes('browser:read') || scopes.includes('browser:navigate') ? ['opera'] : [];
}

function taskRecoveryEvidence() {
  const scopes = state.grant?.scopes ?? selectedScopes();
  const browserOnlyInteractionRequired = scopes.includes('browser:read') || scopes.includes('browser:navigate');
  const directCapabilitySufficient = !browserOnlyInteractionRequired && scopes.includes('scrape:public');
  return {
    values: { directCapabilitySufficient, browserOnlyInteractionRequired },
    known: { directCapabilitySufficient: true, browserOnlyInteractionRequired: true },
    sources: {
      directCapabilitySufficient: 'ui:granted-task-scope',
      browserOnlyInteractionRequired: 'ui:granted-task-scope'
    }
  };
}

function rememberCapture(capture) {
  if (!capture?.id) return;
  if (!state.captureIds.includes(capture.id)) state.captureIds.push(capture.id);
}

function browserInspectBody(tool) {
  return {
    tool,
    targetUrl: $('#url').value.trim(),
    args: {},
    recoveryEvidence: taskRecoveryEvidence(),
    providerPageEvidence: 'unknown'
  };
}

function renderEvidence(evidence = state.runtimeEvidence) {
  if (!evidence) return;
  const known = RECOVERY_BOOLEAN_KEYS.filter(key => evidence.known?.[key]).length;
  $('#evidenceState').textContent = `${known}/8 recovery booleans known`;
  $('#routeState').textContent = state.browserRoute ?? (evidence.complete ? 'route evidence complete' : 'route evidence pending');
}

function markResultStale() {
  state.resultBinding = null;
  $('#exportBtn').disabled = true;
  $('#analysisState').textContent = state.lastResult ? 'stale · previous proposal' : 'waiting';
  $('#analysisState').classList.add('muted');
}
$('#url').addEventListener('input', markResultStale);

$('#grantBtn').addEventListener('click', async () => {
  await ensureSession();
  $('#notice').showModal();
});

$('#acceptGrant').addEventListener('click', async e => {
  e.preventDefault();
  try {
    await ensureSession();
    const targetUrl = $('#url').value.trim();
    const data = await api('/api/browser/grants', { method: 'POST', body: JSON.stringify({ targetUrl, scopes: selectedScopes(), providers: selectedProviders(), accepted: true, noticeVersion: NOTICE_VERSION }) });
    markResultStale();
    state.grant = { token: data.token, ...data.grant };
    const grantId = state.grant.id;
    setTimeout(() => { if (state.grant?.id === grantId) markResultStale(); }, Math.max(0, state.grant.expiresAt - Date.now()));
    renderEvidence(state.runtimeEvidence);
    $('#grantCheck').textContent = '✓';
    $('#authState').textContent = 'granted';
    $('#authState').classList.remove('muted');
    addReceipt(data.receipt);
    $('#notice').close();
  } catch (err) { alert(err.message); }
});

$('#startBtn').addEventListener('click', async () => {
  const button = $('#startBtn');
  try {
    markResultStale();
    button.disabled = true; button.textContent = 'Inspecting…';
    $('#url').disabled = $('#grantBtn').disabled = true;
    await ensureSession();
    if (!state.grant || !state.grant.scopes.includes('scrape:public') || state.grant.origin !== new URL($('#url').value).origin) {
      $('#notice input[value="scrape:public"]').checked = true;
      $('#notice').showModal();
      throw new Error('Grant public scrape access for this site, then inspect again.');
    }
    const binding = captureBinding($('#url').value, state.grant);
    if (!binding) throw new Error('Grant expired or target changed. Review browser notice.');
    const scrape = await api('/api/scrape', { method: 'POST', body: JSON.stringify({ url: binding.url }) });
    const signals = scrape.signals; addReceipt(scrape.receipt);
    $('#browserAddress').textContent = new URL(signals.url).hostname;
    const captureIds = [];
    const remember = (capture) => { if (capture?.id && !captureIds.includes(capture.id)) captureIds.push(capture.id); };
    if (state.grant.scopes.includes('browser:read')) {
      try {
        const captured = await api('/api/browser/inspect', {
          method: 'POST',
          body: JSON.stringify(browserInspectBody('tab_content'))
        });
        state.browserRoute = captured.decision.route;
        remember(captured.capture);
        captured.receipts?.forEach(addReceipt);
        renderEvidence(captured.evidence);

        try {
          const screenshot = await api('/api/browser/inspect', {
            method: 'POST',
            body: JSON.stringify(browserInspectBody('screenshot'))
          });
          remember(screenshot.capture);
          screenshot.receipts?.forEach(addReceipt);
        } catch (screenshotError) {
          if (Array.isArray(screenshotError.data?.receipts)) screenshotError.data.receipts.forEach(addReceipt);
          else addReceipt(screenshotError.data?.receipt);
        }
      } catch (browserError) {
        state.browserRoute = browserError.data?.decision?.route
          ?? (browserError.data?.evidence?.complete ? 'blocked' : 'evidence pending');
        if (Array.isArray(browserError.data?.receipts)) browserError.data.receipts.forEach(addReceipt);
        else addReceipt(browserError.data?.receipt);
        renderEvidence(browserError.data?.evidence ?? state.runtimeEvidence);
      }
    }
    const analyzed = await api('/api/analyze', {
      method: 'POST',
      body: JSON.stringify({ signals, captureIds })
    });
    addReceipt(analyzed.receipt);

    const handoff = await api('/api/handoff/promptos', {
      method: 'POST',
      body: JSON.stringify({ signals, captureIds })
    });
    addReceipt(handoff.receipt);
    if (!matchesBinding(binding, $('#url').value, state.grant)) throw new Error('Inspection changed or grant expired; proposal not current.');
    const resultHtml = `<h3>${escapeHtml(analyzed.plan.summary)}</h3><p>${escapeHtml(analyzed.plan.direction)}</p><ul>${analyzed.plan.recommendations.map(r => `<li><b>${escapeHtml(r.area)}</b> · ${escapeHtml(r.change)}</li>`).join('')}</ul>`;
    // Commit only after all asynchronous work succeeds for the same bound target.
    state.lastResult = { source: signals, browserEvidence: analyzed.evidence ?? [], makeover: analyzed.plan,
      promptOsHandoff: handoff.artifact, authority: { origin: state.grant.origin, scopes: [...state.grant.scopes],
        providers: [...state.grant.providers], grantExpiresAt: state.grant.expiresAt }, generatedAt: new Date().toISOString() };
    state.resultBinding = binding;

    $('#analysisState').textContent = captureIds.length ? `ready · ${captureIds.length} browser proof` : 'ready · scrape evidence';
    $('#analysisState').classList.remove('muted');
    $('#resultEmpty').classList.add('hidden'); $('#result').classList.remove('hidden');
    $('#result').innerHTML = resultHtml;
    $('#exportBtn').disabled = false;
  } catch (err) {
    if (!/Grant public scrape access/.test(err.message)) alert(err.message);
  } finally { button.disabled = false; button.textContent = 'Inspect site'; $('#url').disabled = $('#grantBtn').disabled = false; }
});

$('#exportBtn').addEventListener('click', () => {
  if (!state.lastResult || !matchesBinding(state.resultBinding, $('#url').value, state.grant)) {
    markResultStale();
    return;
  }
  const bundle = { version: 2, ...state.lastResult, note: 'This file is an evidence-bound proposal. It does not publish changes or transfer browser authority.' };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'makeover.json'; a.click(); URL.revokeObjectURL(a.href);
});

function escapeHtml(s='') { return String(s).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }

api('/api/browser/opera/status').then(s => {
  state.runtimeEvidence = s.runtimeEvidence;
  $('#operaStatus').textContent = s.configured ? 'Opera runtime adapter configured' : 'Opera adapter ready · live attach is separate';
  renderEvidence(s.runtimeEvidence);
}).catch(() => {
  $('#operaStatus').textContent = 'Opera adapter status unavailable';
});
ensureSession().catch(()=>{});

const chatTurns = [];
let chatBusy = false;
function renderStudioChat() {
  $('#studioChatLog').replaceChildren(...chatTurns.map(turn => {
    const p = document.createElement('p');
    const label = document.createElement('strong');
    label.textContent = turn.role === 'user' ? 'You: ' : 'Ghost: ';
    p.append(label, document.createTextNode(turn.content));
    return p;
  }));
}
$('#studioChatForm').addEventListener('submit', async event => {
  event.preventDefault();
  const input = $('#studioChatText'), consent = $('#studioChatConsent');
  if (chatBusy || !state.session || !consent.checked || !input.value.trim()) return;
  chatBusy = true;
  const send = $('#studioChatSend'), clear = $('#studioChatClear');
  send.disabled = clear.disabled = input.disabled = consent.disabled = true;
  $('#studioChatError').textContent = '';
  const next = [...chatTurns.slice(-14), {role:'user',content:input.value.trim()}];
  try {
    const result = await api('/api/studio-chat', {method:'POST',body:JSON.stringify({consent:true,messages:next})});
    chatTurns.splice(0,chatTurns.length,...next,{role:'assistant',content:result.reply});
    input.value = '';
    renderStudioChat();
  } catch (error) {
    $('#studioChatError').textContent = error.message || 'Chat unavailable. Try again.';
    if (error.status === 401) {
      state.session = null;
      chatTurns.length = 0;
      input.value = '';
      consent.checked = false;
      renderStudioChat();
      $('#studioChat').hidden = true;
      await ensureSession().catch(()=>{});
    }
  } finally {
    chatBusy = false;
    send.disabled = clear.disabled = input.disabled = consent.disabled = false;
  }
});
$('#studioChatClear').addEventListener('click', () => {
  if(chatBusy)return;
  chatTurns.length = 0;
  $('#studioChatText').value = '';
  $('#studioChatConsent').checked = false;
  $('#studioChatError').textContent = '';
  renderStudioChat();
});

