const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SCOPES = ['src', 'server/src'];
const EXT = new Set(['.ts', '.tsx', '.js', '.jsx']);
const SKIP = /(node_modules|dist|build|\.next)/;
const FORBIDDEN = /^(react|react-dom|react-router-dom|axios|fastify|express|pg|socket\.io|socket\.io-client|zustand|sonner|lucide-react|@radix-ui|@tauri-apps|@capacitor|@excalidraw|sonner|@\/core\/i18n|@\/shared\/ui|@\/components)/;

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

const files = SCOPES.flatMap((s) => {
  const d = path.join(ROOT, s);
  return fs.existsSync(d) ? walk(d, []) : [];
});

const violations = [];
let domainFiles = 0;
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (!rel.includes('/domain/')) continue;
  domainFiles++;
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
    const spec = m[1];
    if (FORBIDDEN.test(spec) || spec.includes('/presentation/')) {
      violations.push(`${rel} -> ${spec}`);
    }
  }
}

console.log(`Domain files: ${domainFiles}`);
console.log(`Purity violations: ${violations.length}`);
for (const v of violations) console.log('  ' + v);
process.exitCode = violations.length > 0 ? 1 : 0;
