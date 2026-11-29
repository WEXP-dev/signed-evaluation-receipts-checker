import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { verify } from '../src/verify.mjs';

const [inputPath, outputPath] = process.argv.slice(2);
const input = JSON.parse(readFileSync(inputPath));
const observations = input.map(({ordinal, receipt_hex, key_hex}, index) => {
  if (ordinal !== index + 1) throw new Error('unordered receiver inputs');
  const bytes = Buffer.from(receipt_hex, 'hex');
  const key = Buffer.from(key_hex, 'hex');
  return { ordinal, receipt_sha256:createHash('sha256').update(bytes).digest('hex'),
    key_hex, ...verify(bytes,key) };
});
writeFileSync(outputPath, JSON.stringify(observations, null, 2) + '\n', {flag:'wx'});
