// アプリのファイルを、枝 cell-colors-web から読む（マスの色の選び方がこの枝にあるため。色が1つに決まったら読む先を変える）
const path = require('path');
const cp = require('child_process');
const APP = process.env.SUDOKU_APP || path.resolve(__dirname, '../../../../sudoku-app-work');
const BRANCH = process.env.SUDOKU_BRANCH || 'cell-colors-web';
const ts = require(path.join(APP, 'node_modules/typescript'));

const read = (file) => cp.execFileSync('git', ['-C', APP, 'show', `${BRANCH}:${file}`], { encoding: 'utf8', maxBuffer: 1e8 });
const compile = (file, module) => ts.transpileModule(read(file), { compilerOptions: { module, target: ts.ScriptTarget.ES2022, removeComments: true } }).outputText;
// 画面に触らない純粋なファイルを、その場で動かして中身を返す
const run = (file) => {
  const m = { exports: {} };
  new Function('module', 'exports', 'require', compile(file, ts.ModuleKind.CommonJS))(m, m.exports, (p) => run(`${path.posix.join(path.posix.dirname(file), p)}.ts`));
  return m.exports;
};
// ページに入れる形：import の行と export の語を外した、ふつうの JavaScript
const plain = (file) => compile(file, ts.ModuleKind.ESNext).replace(/^import [^;]*;\r?\n/gm, '').replace(/^export \{\};\r?\n?/gm, '').replace(/^export /gm, '').replace(/\r\n/g, '\n').trim();
module.exports = { read, run, plain };
