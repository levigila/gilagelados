import { ESLint } from 'eslint';
import { readFile } from 'node:fs/promises';

const eslint = new ESLint();
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!script) throw new Error('Script principal não encontrado no HTML.');
const results = [
  ...await eslint.lintFiles(['src/**/*.js', 'scripts/**/*.js', 'tests/**/*.js', 'eslint.config.js']),
  ...await eslint.lintText(script[1], { filePath: 'index-inline.js' })
];
const formatter = await eslint.loadFormatter('stylish');
const output = formatter.format(results);
if (output) console.log(output);
if (results.some(result => result.errorCount || result.fatalErrorCount)) process.exitCode = 1;
else console.log('Lint concluído.');
