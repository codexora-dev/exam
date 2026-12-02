'use strict';

const repository = { owner: 'codexora-dev', name: 'exam', branch: 'main' };
const buttons = [...document.querySelectorAll('[data-subject]')];
const refresh = document.getElementById('refresh');
const status = document.getElementById('status');
let checking = false;

function fileUrl(subject) {
  return `https://raw.githubusercontent.com/${repository.owner}/${repository.name}/${repository.branch}/files/${encodeURIComponent(subject)}.pdf`;
}

async function request(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(url, { ...options, cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function checkFiles() {
  if (checking) return;
  checking = true;
  refresh.disabled = true;
  status.textContent = '파일 등록 여부를 확인하고 있어요.';
  let errors = 0;
  let available = 0;
  const stamp = Date.now();
  await Promise.all(buttons.map(async button => {
    const subject = button.dataset.subject;
    button.disabled = true;
    button.textContent = '확인 중';
    try {
      const response = await request(`${fileUrl(subject)}?check=${stamp}`, { method: 'HEAD' });
      if (response.ok) {
        button.disabled = false;
        button.textContent = '해설지 다운로드';
        available++;
      } else if (response.status === 404) {
        button.textContent = '등록 대기';
      } else {
        throw new Error('확인 실패');
      }
    } catch {
      errors++;
      button.textContent = '확인 불가';
    }
    button.setAttribute('aria-label', `${subject} ${button.textContent}`);
  }));
  const time = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  status.textContent = errors ? `일부 파일을 확인하지 못했어요. 다시 확인해주세요. (${time})` : `${available}/6개 등록 · ${time} 확인`;
  checking = false;
  refresh.disabled = false;
}

buttons.forEach(button => button.addEventListener('click', async () => {
  const subject = button.dataset.subject;
  button.disabled = true;
  button.textContent = '다운로드 중';
  try {
    const response = await request(`${fileUrl(subject)}?download=${Date.now()}`);
    if (!response.ok) throw new Error('파일 없음');
    const url = URL.createObjectURL(await response.blob());
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${subject}_해설지.pdf`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    button.textContent = '해설지 다운로드';
    button.disabled = false;
  } catch {
    button.textContent = '확인 불가';
    status.textContent = '파일을 내려받지 못했어요. 등록 확인을 눌러 다시 확인해주세요.';
  }
}));

refresh.addEventListener('click', checkFiles);
checkFiles();
setInterval(() => { if (!document.hidden) checkFiles(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkFiles(); });
