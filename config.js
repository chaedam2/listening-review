/* ============================================================
 * 교차 검토 웹앱 — 서버 주소 설정 (이 파일 하나만 고치면 돼요)
 * 앱스크립트 웹 앱의 /exec 주소를 아래 따옴표 안에 넣어 주세요.
 * ============================================================ */
var API_URL = 'https://script.google.com/macros/s/AKfycbw2zk6zzihz3BL5yMSva2o0sK3diNMaU9UIaoKetZyPGmP9ZEB4lEsR2jet4zAEStez/exec';

/* ---------- 아래는 고치지 않아도 됩니다 ---------- */
var CODE_KEY = 'xr_entry_code';
function getEntryCode() { try { return localStorage.getItem(CODE_KEY) || ''; } catch (e) { return ''; } }
function setEntryCode(v) { try { if (v) localStorage.setItem(CODE_KEY, v); else localStorage.removeItem(CODE_KEY); } catch (e) {} }

/** 입장 코드 입력 창 (여러 요청이 동시에 와도 창은 하나만) */
var _codeAsk = null;
function askEntryCode(msg) {
  if (_codeAsk) return _codeAsk;
  _codeAsk = new Promise(function (resolve) {
    var wrap = document.createElement('div');
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'xr-code-title');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(43,50,64,.45);display:flex;align-items:center;justify-content:center;padding:20px;font-family:"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
    wrap.innerHTML =
      '<form style="background:#fff;border-radius:16px;padding:26px 24px;width:100%;max-width:340px;text-align:center;color:#2b3240">' +
      '<h2 id="xr-code-title" style="margin:0 0 6px;font-size:19px">입장 코드</h2>' +
      '<p style="margin:0 0 16px;font-size:14px;color:#6b7480">단톡방에서 안내받은 입장 코드를 입력해 주세요.</p>' +
      '<label for="xr-code" style="position:absolute;left:-9999px">입장 코드</label>' +
      '<input id="xr-code" type="password" inputmode="numeric" autocomplete="off" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #d5dce6;border-radius:10px;font:inherit;font-size:20px;text-align:center;letter-spacing:.3em">' +
      '<div id="xr-code-err" role="alert" style="min-height:20px;margin:8px 0 4px;font-size:13px;color:#b3261e"></div>' +
      '<button type="submit" style="width:100%;padding:12px;border:0;border-radius:10px;background:#1e7a5f;color:#fff;font:inherit;font-weight:700;cursor:pointer">들어가기</button></form>';
    document.body.appendChild(wrap);
    var input = wrap.querySelector('#xr-code');
    wrap.querySelector('#xr-code-err').textContent = msg || '';
    input.focus();
    wrap.querySelector('form').onsubmit = function (ev) {
      ev.preventDefault();
      var v = input.value.trim();
      if (!v) { input.focus(); return; }
      setEntryCode(v);
      wrap.remove();
      _codeAsk = null;
      resolve(v);
    };
  });
  return _codeAsk;
}

/** 앱스크립트(Api.gs의 doPost)에 함수 이름과 값을 보내고 결과를 받아 옴 */
function api(fn, args) {
  args = (args || []).slice();
  while (args.length && args[args.length - 1] === undefined) args.pop();

  function once() {
    var body = JSON.stringify({ fn: fn, args: args, code: getEntryCode() });
    return fetch(API_URL, {
      method: 'POST',
      // text/plain 으로 보내야 브라우저가 사전 확인 요청 없이 바로 보냄
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body,
      redirect: 'follow',
      // 창을 닫거나 다른 탭으로 갈 때 하는 임시 저장도 끝까지 전송
      keepalive: fn === 'saveDraft' && body.length < 60000
    }).then(function (r) {
      if (!r.ok) throw new Error('서버 응답 오류 (' + r.status + ')');
      return r.json();
    });
  }
  function withRetry() {
    return once().catch(function (e) {
      // 인터넷이 잠깐 끊긴 경우에만 한 번 더 시도
      if (e instanceof TypeError) return new Promise(function (res) { setTimeout(res, 1500); }).then(once);
      throw e;
    });
  }
  function handle(d) {
    if (d && d.needCode) {
      // 처음이거나 코드가 틀리면 입력 창을 띄우고, 입력하면 같은 요청을 다시 보냄
      setEntryCode('');
      return askEntryCode(d.error === '입장 코드를 입력해 주세요.' ? '' : d.error)
        .then(withRetry).then(handle);
    }
    if (!d || !d.ok) throw new Error((d && d.error) || '알 수 없는 오류가 났어요.');
    return d.result;
  }

  return withRetry().then(handle, function (e) {
    if (e instanceof TypeError) throw new Error('서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
    throw e;
  });
}
