const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SCOPES = ['src', 'server/src'];
const EXT = new Set(['.ts', '.tsx', '.js', '.jsx']);
const SKIP = /(node_modules|dist|build|\.next)/;

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP.test(full + path.sep)) walk(full, out);
    } else if (EXT.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

const files = SCOPES.flatMap((scope) => {
  const dir = path.join(ROOT, scope);
  return fs.existsSync(dir) ? walk(dir, []) : [];
});
const fileSet = new Set(files.map((f) => f.replace(/\\/g, '/')));
const graph = new Map();

for (const file of files) {
  const dir = path.dirname(file);
  const text = fs.readFileSync(file, 'utf8');
  const deps = [];
  for (const m of text.matchAll(/from\s+['"](\.[^'"]+)['"]|import\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    const base = path.resolve(dir, m[1] || m[2]).replace(/\\/g, '/');
    const candidates = [base, base + '.ts', base + '.tsx', base + '.js', base + '.jsx', base + '/index.ts', base + '/index.tsx'];
    const hit = candidates.find((c) => fileSet.has(c));
    if (hit) deps.push(hit);
  }
  graph.set(file.replace(/\\/g, '/'), deps);
}

const WHITE = 0;
const GRAY = 1;
const BLACK = 2;
const color = new Map();
const cycles = [];
function dfs(node, stack) {
  color.set(node, GRAY);
  stack.push(node);
  for (const dep of graph.get(node) || []) {
    const state = color.get(dep) || WHITE;
    if (state === GRAY) {
      cycles.push([...stack.slice(stack.indexOf(dep)), dep]);
    } else if (state === WHITE) {
      dfs(dep, stack);
    }
  }
  stack.pop();
  color.set(node, BLACK);
}
for (const node of graph.keys()) if ((color.get(node) || WHITE) === WHITE) dfs(node, []);

console.log(`Scanned ${files.length} files.`);
console.log(`Circular dependencies: ${cycles.length}`);
for (const cycle of cycles) {
  console.log('  ' + cycle.map((f) => path.relative(ROOT, f).replace(/\\/g, '/')).join(' -> '));
}
process.exitCode = cycles.length > 0 ? 1 : 0;
