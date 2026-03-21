// === Utilities ===

function parseLooseJSON(str) {
  try {
    return JSON.parse(str);
  } catch {
    // ProcessOn returns non-standard JSON: unquoted keys, trailing commas, undefined values
    let fixed = str
      .replace(/,\s*([}\]])/g, '$1')           // trailing commas
      .replace(/:\s*undefined\b/g, ':null')     // undefined → null
      .replace(/(\{|,)\s*([a-zA-Z_$][\w$]*)\s*:/g, '$1"$2":'); // quote keys
    return JSON.parse(fixed);
  }
}

// === API Fetch (runs in service worker, outside page CSP) ===

async function fetchDiagramDef(viewLinkId) {
  const params = new URLSearchParams({ viewLinkId: viewLinkId, viewPassword: '' });

  const response = await fetch('https://www.processon.com/api/personal/view/link/v2', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });

  if (!response.ok) throw new Error('API 请求失败: HTTP ' + response.status);

  const json = await response.json();
  if (json.code !== 200 && json.code !== '200') {
    const msg = json.msg || json.message || '未知错误';
    throw new Error('获取图表数据失败: ' + msg);
  }

  const defStr = json.data && json.data.def;
  if (!defStr) throw new Error('图表数据为空');

  // ProcessOn returns non-standard JSON (unquoted keys), fix before parsing
  const def = parseLooseJSON(defStr);
  if (json.data.chart && json.data.chart.category) {
    def.category = json.data.chart.category;
  }
  return def;
}

// === Message Router ===

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'exportMarkdown') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) {
        sendResponse({ error: '未找到活动标签页' });
        return;
      }

      // Step 1: Ask content script for viewLinkId
      chrome.tabs.sendMessage(tabs[0].id, { action: 'getDiagramMarkdown' }, (response) => {
        if (chrome.runtime.lastError) {
          sendResponse({ error: '请在 ProcessOn 分享页面中使用此插件' });
          return;
        }
        if (!response || response.error) {
          sendResponse(response || { error: '未收到响应' });
          return;
        }

        const viewLinkId = response.viewLinkId;
        const pageTitle = response.pageTitle;

        // Step 2: Fetch diagram data from API (in service worker context)
        fetchDiagramDef(viewLinkId)
          .then(def => {
            // Step 3: Send def to content script for conversion (needs DOM for HTML decoding)
            chrome.tabs.sendMessage(tabs[0].id, {
              action: 'convertToMarkdown',
              def: def,
              pageTitle: pageTitle
            }, (convResponse) => {
              if (chrome.runtime.lastError || !convResponse || convResponse.error) {
                const errMsg = (convResponse && convResponse.error) || chrome.runtime.lastError?.message || '转换失败';
                sendResponse({ error: errMsg });
                return;
              }

              // Step 4: Download
              const filename = sanitizeFilename(convResponse.title || 'diagram') + '.md';
              const dataUrl = 'data:text/markdown;charset=utf-8,' + encodeURIComponent(convResponse.markdown);

              chrome.downloads.download({
                url: dataUrl,
                filename: filename,
                saveAs: true
              }, (downloadId) => {
                if (chrome.runtime.lastError) {
                  sendResponse({ error: '下载失败: ' + chrome.runtime.lastError.message });
                } else {
                  sendResponse({ status: 'success', filename: filename });
                }
              });
            });
          })
          .catch(err => sendResponse({ error: err.message }));
      });
    });
    return true; // async response
  }
});

function sanitizeFilename(name) {
  return name
    .replace(/&nbsp;/g, '')
    .replace(/&amp;/g, '')
    .replace(/&lt;/g, '')
    .replace(/&gt;/g, '')
    .replace(/&quot;/g, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .trim()
    .slice(0, 200) || 'diagram';
}
