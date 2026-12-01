import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { blogPathSlug } from '../src/lib/slug/blog-slug-map.ts';

// Exercise the real shard assembler with isolated catalogue responses, without
// connecting to the production database or changing published articles.
const path = 'src/app/sitemap.ts';
const source = ts.createSourceFile(path, fs.readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
const assembler = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === 'buildShardEntries');
assert.ok(assembler);
let staticEntries = [], articles = [], pairs = [], staticCalls = 0;
const warnings = [];
const context = {
  MAX_URLS_PER_SHARD: 45_000,
  staticAndSmallCatalogEntries: async () => { staticCalls++; return staticEntries; },
  articleEntriesForShard: async () => articles,
  pairEntriesForShard: async () => pairs,
  console: { error: message => warnings.push(message) },
};
vm.createContext(context);
vm.runInContext(ts.transpileModule(assembler.getText(source), {
  compilerOptions: { target: ts.ScriptTarget.ES2020 },
}).outputText, context);
const build = shard => context.buildShardEntries('https://fixpoint.ae', shard);
let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log(`PASS ${name}`); };

const slugA = 'washing-machine-not-spinning-industrial-area-7-sharjah';
const slugB = 'washing-machine-vibration-problem-industrial-area-7-sharjah';
const arUrl = `https://fixpoint.ae/ar/blog/${blogPathSlug('ar', slugA)}`;
check('reproduce the observed Arabic mapping collision', () => {
  assert.equal(blogPathSlug('ar', slugA), blogPathSlug('ar', slugB));
});
const first = { url: arUrl, lastModified: '2026-09-18T12:16:09.916Z' };
const enA = { url: `https://fixpoint.ae/en/blog/${slugA}` };
const enB = { url: `https://fixpoint.ae/en/blog/${slugB}` };
articles = [first, enA, { url: arUrl, lastModified: '2026-09-18T12:18:20.269Z' }, enB];
let result = await build(35);
check('emit one public Arabic destination and preserve both English articles', () => {
  assert.deepEqual(Array.from(result, x => x.url), [arUrl, enA.url, enB.url]);
});
check('preserve the first entry and source metadata without inventing dates', () => {
  assert.equal(result[0], first);
  assert.equal(articles.length, 4);
  assert.equal(staticCalls, 0);
});

const home = { url: 'https://fixpoint.ae/en', priority: 1, changeFrequency: 'weekly' };
staticEntries = [home]; articles = [{ ...home, priority: 0.7 }];
pairs = [{ url: 'https://fixpoint.ae/ar' }, { ...home }];
result = await build(0);
check('deduplicate across entry providers while retaining order and metadata', () => {
  assert.deepEqual(Array.from(result, x => x.url), [home.url, pairs[0].url]);
  assert.equal(result[0], home);
  assert.equal(staticCalls, 1);
});
staticEntries = []; articles = []; pairs = [];
result = await build(1);
check('empty shards remain empty', () => assert.equal(result.length, 0));

articles = [{ url: arUrl }, { url: decodeURIComponent(arUrl) }, { url: arUrl + '/' }];
result = await build(1);
check('avoid speculative URL normalization or destination merging', () => assert.equal(result.length, 3));

articles = [{ url: 'https://fixpoint.ae/en/services/electrical' }];
pairs = Array.from({ length: 45_000 }, (_, i) => ({ url: `https://fixpoint.ae/en/example-${i}` }));
result = await build(1);
check('retain the existing per-shard ceiling', () => {
  assert.equal(result.length, 45_000);
  assert.equal(result[0], articles[0]);
  assert.equal(result.at(-1), pairs[44_998]);
  assert.equal(warnings.length, 1);
});
pairs = [...Array(30).fill(articles[0]), ...pairs.slice(0, 44_999)];
result = await build(1);
check('remove repeated URLs before final truncation so unique entries retain capacity', () => {
  assert.equal(result.length, 45_000);
  assert.equal(result.at(-1).url, 'https://fixpoint.ae/en/example-44998');
  assert.equal(warnings.length, 1);
});
console.log(`${checks} sitemap assembly checks passed.`);
