// npm run check: fails if a text is missing or unused, a script doesn't parse, or a page points to a missing file
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const at = (file) => path.join(ROOT, file);
const read = (file) => fs.readFileSync(at(file), 'utf8');
const problems = [];

require(at('js/strings.js'));
require(at('js/tasks.js'));
const { STRINGS, SITE, tasks } = globalThis.MF;
tasks.TASKS.forEach((task, i) => { if (!task.text) problems.push(`task ${i} has no text`); });

const pages = fs.readdirSync(ROOT).filter((file) => file.endsWith('.html'));
const scripts = ['sw.js', ...fs.readdirSync(at('js')).map((file) => `js/${file}`)];
const used = new Set();   // any text that is mentioned
const direct = new Set(); // t('key') and data-t="key", which must exist
for (const file of [...pages, ...scripts]) {
    const text = read(file);
    if (file.endsWith('.js')) {
        try { new vm.Script(text, { filename: file }); } catch (error) { problems.push(`${file}: ${error.message}`); }
    }
    if (file === 'js/strings.js') continue;
    for (const [, key] of text.matchAll(/(?:data-t="|\bt\(')(\w+)/g)) { direct.add(key); used.add(key); }
    for (const [, args] of text.matchAll(/\bt\(([^()]*)/g)) for (const [, key] of args.matchAll(/'(\w+)'/g)) used.add(key);
    if (file.endsWith('.html')) {
        for (const [, ref] of text.matchAll(/(?:src|href)="([^"#:]+)"/g)) if (!fs.existsSync(at(ref))) problems.push(`${file} points to a missing file: ${ref}`);
        for (const [url] of text.matchAll(/https:\/\/[^"<\s]+/g)) if (!url.startsWith(SITE)) problems.push(`${file} has an address outside ${SITE}: ${url}`);
    }
}
for (const key of direct) if (!(key in STRINGS)) problems.push(`text "${key}" is used but not defined`);
for (const key of Object.keys(STRINGS)) if (!used.has(key)) problems.push(`text "${key}" is never used`);

const [, cached] = read('sw.js').match(/const FILES = \[([\s\S]*?)\]/);
for (const [, file] of cached.matchAll(/'([^']+)'/g)) if (!fs.existsSync(at(file))) problems.push(`sw.js caches a missing file: ${file}`);
for (const file of scripts.slice(1)) if (!cached.includes(`'${file}'`)) problems.push(`sw.js doesn't cache ${file}`);

if (problems.length) {
    console.error(problems.map((problem) => `✗ ${problem}`).join('\n'));
    process.exit(1);
}
console.log(`✓ check: ${Object.keys(STRINGS).length} texts, ${tasks.TASKS.length} tasks`);
