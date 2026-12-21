const PYODIDE_VERSION = '0.29.5';
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

const FIGURES_PY = [
  'import base64, io',
  '_anticeil_images = []',
  'try:',
  '    import matplotlib.pyplot as plt',
  '    for _number in plt.get_fignums():',
  '        _buffer = io.BytesIO()',
  "        plt.figure(_number).savefig(_buffer, format='png', bbox_inches='tight')",
  '        _anticeil_images.append(base64.b64encode(_buffer.getvalue()).decode())',
  "    plt.close('all')",
  'except Exception:',
  '    pass',
  '_anticeil_images',
].join('\n');

const DISPLAY_PY = [
  'import base64, io',
  'def display(obj):',
  '    buffer = io.BytesIO()',
  '    try:',
  "        obj.save(buffer, format='PNG')",
  '    except Exception:',
  '        try:',
  "            obj.savefig(buffer, format='png')",
  '        except Exception:',
  '            return',
  '    try:',
  '        import js',
  '        js.__anticeilPush(base64.b64encode(buffer.getvalue()).decode())',
  '    except Exception:',
  '        pass',
].join('\n');

export function buildPythonPreviewSrcDoc(code: string): string {
  const sourceLiteral = JSON.stringify(code).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 1rem; min-height: 100vh;
    background: #0f172a; color: #e2e8f0;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px;
  }
  #status { color: #7dd3fc; margin-bottom: 0.75rem; }
  #status.error { color: #f87171; }
  #output { margin: 0 0 1rem; white-space: pre-wrap; word-break: break-word; line-height: 1.5; }
  #figures img { display: block; max-width: 100%; height: auto; margin: 0.75rem 0; border-radius: 8px; background: #fff; }
</style>
</head>
<body>
<div id="status">Menyiapkan Python (Pyodide)...</div>
<div id="figures"></div>
<pre id="output"></pre>
<script type="module">  const INDEX_URL = ${JSON.stringify(PYODIDE_CDN)};
  const source = ${sourceLiteral};
  const FIGURES_PY = ${JSON.stringify(FIGURES_PY)};
  const DISPLAY_PY = ${JSON.stringify(DISPLAY_PY)};
  const MAX_FRAMES = 120;

  const status = document.getElementById('status');
  const output = document.getElementById('output');
  const figures = document.getElementById('figures');
  const frames = [];

  globalThis.__anticeilPush = (encoded) => {
    if (frames.length < MAX_FRAMES) frames.push(encoded);
  };

  function append(text) {
    output.textContent += text + '\\n';
  }

  function renderFrames() {
    if (frames.length === 0) return;
    const img = document.createElement('img');
    figures.appendChild(img);
    if (frames.length === 1) {
      img.src = 'data:image/png;base64,' + frames[0];
      return;
    }
    const caption = document.createElement('div');
    caption.textContent = frames.length + ' frame, diputar sebagai animasi';
    caption.style.color = '#94a3b8';
    caption.style.marginTop = '0.5rem';
    figures.appendChild(caption);
    let index = 0;
    img.src = 'data:image/png;base64,' + frames[0];
    setInterval(() => {
      index = (index + 1) % frames.length;
      img.src = 'data:image/png;base64,' + frames[index];
    }, 50);
  }

  const IMAGE_TYPES = {
    gif: 'image/gif',
    png: 'image/png',
    apng: 'image/apng',
    webp: 'image/webp',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
  };
  const MAX_SAVED_FILES = 3;
  const MAX_SAVED_BYTES = 8 * 1024 * 1024;

  function showSavedFiles(pyodide) {
    let entries = [];
    try {
      entries = pyodide.FS.readdir('/home/pyodide');
    } catch {
      return;
    }
    let shown = 0;
    for (const name of entries) {
      if (shown >= MAX_SAVED_FILES) break;
      const extension = name.split('.').pop().toLowerCase();
      const mime = IMAGE_TYPES[extension];
      if (!mime || name.startsWith('.')) continue;
      try {
        const bytes = pyodide.FS.readFile('/home/pyodide/' + name);
        if (bytes.length > MAX_SAVED_BYTES) continue;
        let binary = '';
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + 0x8000));
        }
        const img = document.createElement('img');
        img.src = 'data:' + mime + ';base64,' + btoa(binary);
        figures.appendChild(img);
        shown += 1;
      } catch {
        continue;
      }
    }
  }

  function demoteOutputIfVisual() {
    if (figures.children.length === 0) return;
    output.style.opacity = '0.7';
    output.style.fontSize = '12px';
  }

  try {
    const { loadPyodide } = await import(INDEX_URL + 'pyodide.mjs');
    const pyodide = await loadPyodide({ indexURL: INDEX_URL });

    const wantsMatplotlib = /matplotlib/.test(source);
    const wantsNumpy = wantsMatplotlib || /\\b(import|from)\\s+numpy\\b/.test(source);
    const wantsPillow = /\\bPIL\\b|display\\(/.test(source);
    const packages = [];
    if (wantsNumpy) packages.push('numpy');
    if (wantsMatplotlib) packages.push('matplotlib');

    if (packages.length > 0) {
      status.textContent = 'Menyiapkan paket (' + packages.join(', ') + ')...';
      await pyodide.loadPackage(packages).catch((error) => {
        append('[sebagian paket gagal dimuat: ' + (error && error.message ? error.message : error) + ']');
      });
    }
    if (wantsPillow) {
      await pyodide.loadPackage(['pillow']).catch(() => {});
    }

    pyodide.setStdout({ batched: (text) => append(text) });
    pyodide.setStderr({ batched: (text) => append(text) });
    pyodide.runPython(DISPLAY_PY);

    status.textContent = 'Menjalankan kode...';
    const started = performance.now();

    try {
      await pyodide.runPythonAsync(source);
    } catch (error) {
      append(error && error.message ? error.message : String(error));
    }

    status.textContent = 'Selesai dalam ' + Math.round(performance.now() - started) + ' ms';

    try {
      const images = await pyodide.runPythonAsync(FIGURES_PY);
      const list = images && images.toJs ? images.toJs() : [];
      for (const encoded of list) {
        const img = document.createElement('img');
        img.src = 'data:image/png;base64,' + encoded;
        figures.appendChild(img);
      }
    } catch (error) {
      append('[gagal mengambil figure: ' + (error && error.message ? error.message : error) + ']');
    }

    renderFrames();
    showSavedFiles(pyodide);
    demoteOutputIfVisual();
  } catch (error) {
    status.classList.add('error');
    status.textContent = 'Pyodide gagal dimuat: ' + (error && error.message ? error.message : error);
  }
</script>
</body>
</html>`;
}
