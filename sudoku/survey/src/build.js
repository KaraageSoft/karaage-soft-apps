// アンケートのページを組み立てる（2026-12-26）。アプリの色の計算・盤面・アイコンを page.html に入れて書き出す。
//
//   node build.js                         … 公開するページ ../index.html（答えは本番のサーバーへ送る）
//   node build.js sample <書き出す先>     … 見本（どこにも送らず、点の入り方と集計の見え方を出す）
//   API=http://localhost:8787 node build.js test <書き出す先>   … 手元のサーバーで試すもの
//
// 色はアプリのファイル（logic/palettes.ts・logic/cellLooks.ts）をそのまま動かすので、ゲームの画面とずれない。
// 出す組み合わせは、サーバーの一覧（アプリの server/src/surveys.ts）にあるものだけ。ゲームにだけある組み合わせを選んでいる人の色は、
// 4つのマスの色で渡ってくるので「その他」になる。色を変えたら、先にサーバーを出してからページを出す（知らない答えは断られる）
// アプリの場所は環境変数 SUDOKU_APP（無ければ、このリポジトリの隣の sudoku-app-work）
const fs = require('fs');
const path = require('path');
const { read, run, plain } = require('./load.js');

const at = (name) => path.join(__dirname, name);
const { PALETTES } = run('components/logic/palettes.ts');
const { CELL_GROUPS, cellGroupName } = run('components/logic/cellLooks.ts');
const code = plain('components/logic/cellLooks.ts');
// アンケートの名前と、そこで選べる組み合わせ。黄色と緑を濃くした 2026-12-31 に cell-looks-1226 から分けた（前の答えと混ぜて数えないため）
const NAME = 'cell-looks-1231';
const taken = Object.keys(run('server/src/surveys.ts').SURVEYS[NAME].fields.look.values).filter((v) => v !== 'X' && v !== 'none');
const shown = CELL_GROUPS.filter((g) => taken.includes(g));
if (shown.length !== taken.length) throw new Error(`サーバーの一覧にあるのに、ゲームに無い組み合わせがある：${taken.filter((g) => !shown.includes(g))}`);

// ページで使う組と役割だけにする（明るい画面とダーク。濃い色を選んだときの線と光は「くっきり」の組から取る）
const IDS = ['std', 'clear', 'dark', 'dclear'];
const used = new Set(['page', 'ink', 'rule', 'padText', 'padPick', 'padFill', 'padFrame', 'padNone', 'tint', 'clear', 'bad']);
const roles = code.match(/const BOARD_ROLES = \[([\s\S]*?)\];/)[1].match(/'(\w+)'/g).map((r) => r.slice(1, -1));
roles.forEach((r) => used.add(r));
const palettes = IDS.map((id) => `    ${id}: ${JSON.stringify(Object.fromEntries(Object.entries(PALETTES[id]).filter(([k]) => used.has(k) || k === 'id' || k === 'dark' || k === 'key')))},`).join('\n');
const looks = `(() => {
    const PALETTES = {
${palettes.replace(/^/gm, '  ')}
    };
    const isDarkPalette = (id) => id === 'dark' || id === 'dclear';
    const paletteOf = (tone, dark) => (dark ? { std: 'dark', clear: 'dclear' }[tone] : tone);
${code.replace(/^/gm, '    ')}
    return { CELL_GROUPS: ${JSON.stringify(shown)}, CELL_HUES, CELL_DEPTHS, cellGroupName, depthOf, hueOf, isMixText, mixOf, mixText, paletteWith, tintColor, tintFor };
  })()`;

let page = fs.readFileSync(at('page.html'), 'utf8').replace(/\r\n/g, '\n');
const put = (key, value, times = 1) => {
  const parts = page.split(key);
  if (parts.length - 1 !== times) throw new Error(`${key} が ${parts.length - 1} か所`);
  page = parts.join(value);
};
put('__LOOKS__', looks);
put('__NAME__', NAME);
put('__GIVEN__', '800400735500000010032590080400000070008009000957600008010908007000205090000014006');
put('__BOARD__', '800420735500007010032590084400000570008009400957600028010908007600205090200014006');
put('__ICON__', `data:image/png;base64,${fs.readFileSync(at('../../img/icon.png')).toString('base64')}`, 2);

// 見本だけの所と、元の形の説明を外す
const live = (api) => {
  const html = page.replace('__API__', () => JSON.stringify(api))
    .replace(/[ \t]*(?:\/\*|<!--)見本だけ(?:\*\/|-->)[\s\S]*?(?:\/\*|<!--)ここまで(?:\*\/|-->)\n/g, '')
    .replace(/<meta name="claude:search"[^>]*>\n/, '')
    .replace(/<!--\n[\s\S]*?\n-->\n/, '<!-- 数独のお勉強のアンケート。src/page.html から src/build.js で作ったもの（ここは直さない） -->\n');
  if (/見本だけ|見本です|見本なので|ここまで[*-]/.test(html)) throw new Error('見本だけの所が残った');
  return html;
};
const SERVER = 'https://sudoku-api.karaage-soft.workers.dev'; // アプリの logic/daily.ts の DAILY_API と同じ
const [mode = 'live', out] = process.argv.slice(2);
const made = { live: () => live(SERVER), test: () => live(process.env.API), sample: () => page.replace('__API__', () => "''") }[mode]?.();
if (!made || (mode !== 'live' && !out) || (mode === 'test' && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.API ?? ''))) throw new Error('使い方は、このファイルの頭に');
if (shown.some((g) => !cellGroupName(g))) throw new Error('組み合わせの名前が無い');
if (!read('components/logic/daily.ts').includes(`'${SERVER}'`)) throw new Error('アプリの送り先（DAILY_API）と違う');
const file = mode === 'live' ? at('../index.html') : path.resolve(out);
fs.writeFileSync(file, made);
console.log(`${{ live: '公開するページ', test: '手元で試すページ', sample: '見本' }[mode]}：${path.basename(path.dirname(file))}/${path.basename(file)}（${made.length} 字）`);
