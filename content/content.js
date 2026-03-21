// === Utilities ===

function decodeHTMLEntities(str) {
  if (!str) return '';
  const el = document.createElement('textarea');
  el.innerHTML = str;
  return el.value;
}

function extractViewLinkId() {
  const match = window.location.pathname.match(/\/view\/link\/([a-f0-9]+)/);
  if (!match) throw new Error('不是有效的 ProcessOn 分享链接');
  return match[1];
}

// === Mind Map Converter ===

function convertMindMap(def) {
  // def IS the root node (root: true is a boolean marker, not a child object)
  const title = decodeHTMLEntities(def.title || '未命名思维导图');
  const lines = ['# ' + title, ''];
  renderChildren(def.children, 0, lines);
  return lines.join('\n');
}

function renderChildren(children, depth, lines) {
  if (!children || !children.length) return;
  const indent = '  '.repeat(depth);
  for (const node of children) {
    const text = decodeHTMLEntities(node.title || '');
    if (!text) {
      if (node.children && node.children.length) {
        renderChildren(node.children, depth, lines);
      }
      continue;
    }

    let line = indent + '- ' + text;

    if (node.tags && node.tags.length) {
      const tags = node.tags.map(t => decodeHTMLEntities(t.text)).filter(Boolean);
      if (tags.length) line += ' `' + tags.join('` `') + '`';
    }

    lines.push(line);

    if (node.children && node.children.length) {
      renderChildren(node.children, depth + 1, lines);
    }
  }
}

// === Flowchart Converter ===

function convertFlowchart(def) {
  const elements = def.elements;
  if (!elements) throw new Error('无效的流程图数据');

  const shapes = {};
  const linkers = [];

  for (const [id, elem] of Object.entries(elements)) {
    if (elem.name === 'linker') {
      linkers.push(elem);
    } else if (elem.name === 'shape' || elem.name === 'text') {
      shapes[id] = elem;
    }
  }

  if (Object.keys(shapes).length === 0) {
    throw new Error('流程图中没有找到任何图形元素');
  }

  const nodeIdMap = {};
  let counter = 0;
  for (const id of Object.keys(shapes)) {
    nodeIdMap[id] = 'N' + counter;
    counter++;
  }

  const lines = ['flowchart TD'];

  for (const [id, shape] of Object.entries(shapes)) {
    const text = getShapeText(shape);
    const syntax = getShapeSyntax(shape);
    lines.push('    ' + nodeIdMap[id] + syntax[0] + text + syntax[1]);
  }

  for (const linker of linkers) {
    if (!linker.from || !linker.to) continue;
    const fromId = nodeIdMap[linker.from.id];
    const toId = nodeIdMap[linker.to.id];
    if (!fromId || !toId) continue;

    const label = linker.text ? decodeHTMLEntities(linker.text) : '';
    const arrow = label ? ' -->|' + label + '| ' : ' --> ';
    lines.push('    ' + fromId + arrow + toId);
  }

  const title = def.title || '未命名流程图';
  return '# ' + decodeHTMLEntities(title) + '\n\n```mermaid\n' + lines.join('\n') + '\n```';
}

function getShapeText(shape) {
  if (shape.textBlock && shape.textBlock.length) {
    return shape.textBlock
      .map(tb => decodeHTMLEntities(tb.text || ''))
      .join('\n')
      .replace(/"/g, '#quot;');
  }
  return decodeHTMLEntities(shape.title || '未命名').replace(/"/g, '#quot;');
}

function getShapeSyntax(shape) {
  const title = (shape.title || '').toLowerCase();
  if (title.includes('diamond') || title.includes('判断') || title.includes('决策')) {
    return ['{', '}'];
  }
  if (title.includes('rounded') || title.includes('圆角') || title.includes('开始') || title.includes('结束')) {
    return ['(', ')'];
  }
  if (title.includes('circle') || title.includes('圆形')) {
    return ['((', '))'];
  }
  if (title.includes('stadium') || title.includes('胶囊')) {
    return ['([', '])'];
  }
  return ['[', ']'];
}

// === Dispatcher ===

function convertToMarkdown(def) {
  const category = def.category || '';

  // Mind map: def itself is the root node, has children array and root: true
  if (category.startsWith('mind_') || (def.root === true && Array.isArray(def.children))) {
    return convertMindMap(def);
  }

  return convertFlowchart(def);
}

function extractTitle(def) {
  if (def.title) return decodeHTMLEntities(def.title);
  return null;
}

// === Message Handler ===

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getDiagramMarkdown') {
    handleExport()
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ error: err.message }));
    return true;
  }

  if (message.action === 'convertToMarkdown') {
    // Background fetched the def, now convert in page context (for DOM-based HTML decoding)
    try {
      const def = message.def;
      const markdown = convertToMarkdown(def);
      const title = extractTitle(def) || message.pageTitle || 'diagram';
      sendResponse({ markdown, title });
    } catch (err) {
      sendResponse({ error: err.message });
    }
    return true;
  }
});

async function handleExport() {
  const viewLinkId = extractViewLinkId();
  return { viewLinkId, pageTitle: document.title };
}
