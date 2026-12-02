'use strict';
const links = [...document.querySelectorAll('[data-subject]')];
const refresh = document.getElementById('refresh');
const status = document.getElementById('status');
const count = document.getElementById('count');
const downloadLogUrl = 'https://hlglstdtgcodblynicmh.supabase.co/rest/v1/exam_download_logs';
const supabasePublishableKey = 'sb_publishable_4bbhUwMqPpEkklFOG1GjXA_0PFaUwSO';
let checking = false;
function fileUrl(subject) { return new URL(`files/${encodeURIComponent(subject)}.pdf`, document.baseURI).href; }
function updateLink(link, state) {
  const subject = link.dataset.subject;
  const ready = state === 'ready';
  link.setAttribute('aria-disabled', String(!ready));
  link.setAttribute('aria-label', `${subject} ${ready ? 'PDF 다운로드' : state === 'missing' ? '등록 대기' : state === 'error' ? '확인 불가' : '확인 중'}`);
  link.textContent = ready ? '다운로드' : state === 'missing' ? '등록 대기' : state === 'error' ? '확인 불가' : '확인 중';
  const label = document.querySelector(`[data-state-for="${subject}"]`);
  label.textContent = ready ? 'PDF · 등록 완료' : state === 'missing' ? 'PDF 등록 전' : state === 'error' ? '다시 확인해주세요' : '파일 확인 중';
  label.classList.toggle('ready', ready);
  if (ready) {
    link.href = fileUrl(subject);
    link.download = `${subject}_해설지.pdf`;
    link.removeAttribute('tabindex');
  } else {
    link.removeAttribute('href');
    link.removeAttribute('download');
    link.setAttribute('tabindex', '-1');
  }
}
async function checkFiles() {
  if (checking) return;
  checking = true;
  refresh.disabled = true;
  status.textContent = '등록 여부 확인 중';
  let available = 0, errors = 0;
  await Promise.all(links.map(async link => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      // Check the exact hosted PDF that the download link will serve.
      const response = await fetch(`${fileUrl(link.dataset.subject)}?check=${Date.now()}`, {method: 'HEAD', cache: 'no-store', signal: controller.signal});
      if (response.ok && /application\/pdf/i.test(response.headers.get('content-type') || '')) { available++; updateLink(link, 'ready'); }
      else if (response.status === 404) updateLink(link, 'missing');
      else throw new Error('File unavailable');
    } catch { errors++; updateLink(link, 'error'); }
    finally { clearTimeout(timeout); }
  }));
  count.textContent = String(available);
  const time = new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul', hour:'2-digit', minute:'2-digit', hour12:false}).format(new Date());
  status.textContent = errors ? `일부 확인 실패 · 새로 확인을 눌러주세요` : `${available}/6개 등록 · ${time} 확인`;
  checking = false;
  refresh.disabled = false;
}
links.forEach(link => link.addEventListener('click', event => {
  if (link.getAttribute('aria-disabled') === 'true') {
    event.preventDefault();
    return;
  }

  fetch(downloadLogUrl, {
    method: 'POST',
    headers: {
      apikey: supabasePublishableKey,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({file_id: `files/${link.dataset.subject}.pdf`}),
    keepalive: true,
  }).then(response => {
    if (!response.ok) console.warn('다운로드 기록 실패', response.status);
  }).catch(error => console.warn('다운로드 기록 실패', error));
}));
const inKakao = /KAKAOTALK/i.test(navigator.userAgent);
document.getElementById('kakao-notice').hidden = !inKakao;
document.querySelectorAll('.copy-link').forEach(button => button.addEventListener('click', async () => {
  const url = new URL('./', document.baseURI).href;
  const message = button.parentElement.querySelector('.copy-status');
  try {
    await navigator.clipboard.writeText(url);
    message.textContent = '주소를 복사했어요.';
  } catch {
    const help = document.querySelector('.help');
    help.open = true;
    const fallback = document.querySelector('.copy-fallback');
    fallback.hidden = false;
    const input = fallback.querySelector('input');
    input.value = url;
    input.focus(); input.select();
    message.textContent = '아래 주소를 직접 복사해주세요.';
  }
}));
refresh.addEventListener('click', checkFiles);
checkFiles();
setInterval(() => {if (!document.hidden) checkFiles();}, 60000);
document.addEventListener('visibilitychange', () => {if (!document.hidden) checkFiles();});
