const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SCOPES = ['src', 'server/src'];
const EXT = new Set(['.ts', '.tsx', '.js', '.jsx']);
const SKIP = /(node_modules|\\dist\\|\\build\\|\.next)/;
const LIMIT = 500;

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

const measured = files.map((file) => ({
  path: path.relative(ROOT, file).replace(/\\/g, '/'),
  lines: fs.readFileSync(file, 'utf8').split('\n').length,
}));

const over = measured.filter((f) => f.lines > LIMIT).sort((a, b) => b.lines - a.lines);

console.log(`Scanned ${measured.length} files.`);
console.log(`Files over ${LIMIT} lines: ${over.length}`);
for (const f of over) console.log(String(f.lines).padStart(6), f.path);

process.exitCode = over.length > 0 ? 1 : 0;
