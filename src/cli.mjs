import { openSync, readSync, closeSync } from 'node:fs';
import { MAX_BYTES } from './json.mjs';
import { verify } from './verify.mjs';

function readBounded(path, limit) {
  const fd = openSync(path, 'r');
  try {
    const result = Buffer.alloc(limit + 1);
    let count = 0;
    while (count < result.length) {
      const n = readSync(fd, result, count, result.length - count, null);
      if (!n) break;
      count += n;
    }
    return result.subarray(0, count);
  } finally { closeSync(fd); }
}

try {
  const args = process.argv.slice(2);
  if (args.length !== 2) throw new Error('Usage: node src/cli.mjs RECEIPT_FILE RAW_PUBLIC_KEY_FILE');
  const key = readBounded(args[1], 32);
  const result = key.length === 32 ? verify(readBounded(args[0], MAX_BYTES), key) :
    { verdict: 'INPUT_ERROR', step: null };
  console.log(JSON.stringify(result));
  process.exitCode = result.verdict === 'PASS' ? 0 : result.verdict === 'FAIL' ? 1 : 2;
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
