const exportBtn = document.getElementById('exportBtn');
const statusEl = document.getElementById('status');

function setStatus(type, text) {
  statusEl.className = 'status ' + type;
  statusEl.textContent = text;
}

exportBtn.addEventListener('click', () => {
  exportBtn.disabled = true;
  setStatus('loading', '正在获取图表数据...');

  chrome.runtime.sendMessage({ action: 'exportMarkdown' }, (response) => {
    exportBtn.disabled = false;

    if (chrome.runtime.lastError) {
      setStatus('error', chrome.runtime.lastError.message);
      return;
    }

    if (response && response.error) {
      setStatus('error', response.error);
    } else if (response && response.status === 'success') {
      setStatus('success', '已下载: ' + response.filename);
    } else {
      setStatus('error', '未知错误');
    }
  });
});
