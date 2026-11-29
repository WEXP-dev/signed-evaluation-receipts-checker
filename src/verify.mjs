import { parseObject, canonical, isObject, FormatError, LimitError } from './json.mjs';
import { signatureFailure } from './ed25519.mjs';

export const TYPE = 'application/vnd.signed-evidence.eval-receipt+json';
const SCHEMA = 'https://signed-evidence.org/eval-receipt/v1';
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const DECIMAL = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/;
const STAMP = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})Z$/;
const required = ['schema', 'suite', 'suite_version', 'metric', 'comparator', 'threshold',
  'score', 'passed', 'n', 'model_id_commit', 'dataset_id_commit', 'commit_alg', 'timestamp'];
const operators = ['>=', '>', '<=', '<'];

function members(obj, required, optional) {
  if (!isObject(obj) || !required.every(name => Object.hasOwn(obj, name))) return false;
  const expected = required.length + Number(optional !== undefined && Object.hasOwn(obj, optional));
  return Object.keys(obj).length === expected;
}

function base64(s) {
  if (typeof s !== 'string') return null;
  const bytes = Buffer.from(s, 'base64');
  return bytes.toString('base64') === s ? bytes : null;
}

function validTimestamp(s) {
  const match = STAMP.exec(s);
  if (!match) return false;
  const [y, m, d, h, min, sec] = match.slice(1).map(Number);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return m >= 1 && m <= 12 && d >= 1 && d <= days[m-1] && h <= 23 && min <= 59 && sec <= 59;
}

function payloadShape(p) {
  if (!members(p, required, 'criteria_digest')) return false;
  if (!Object.keys(p).every(k => k === 'n' || k === 'passed' || typeof p[k] === 'string')) return false;
  return p.schema === SCHEMA && p.commit_alg === 'sha256-salted-v1' &&
    p.suite.length > 0 && p.suite_version.length > 0 && p.metric.length > 0 &&
    operators.includes(p.comparator) && DECIMAL.test(p.score) && DECIMAL.test(p.threshold) &&
    typeof p.passed === 'boolean' && Number.isSafeInteger(p.n) && p.n >= 1 && validTimestamp(p.timestamp);
}

function parts(s) {
  const negative = s.startsWith('-');
  const [whole, rawFraction = ''] = (negative ? s.slice(1) : s).split('.');
  // Walk backwards once even when the fraction has many zeros.
  let end = rawFraction.length;
  while (end && rawFraction[end-1] === '0') end--;
  const fraction = rawFraction.slice(0, end);
  return { negative: negative && (whole !== '0' || end > 0), whole, fraction };
}

function cmp(a,b) { return a < b ? -1 : a > b ? 1 : 0; }

export function compareDecimals(left, right) {
  const a = parts(left), b = parts(right);
  if (a.negative !== b.negative) return a.negative ? -1 : 1;
  const magnitude = cmp(a.whole.length, b.whole.length) || cmp(a.whole, b.whole) ||
    cmp(a.fraction, b.fraction);
  return magnitude === 0 ? 0 : a.negative ? -magnitude : magnitude;
}

export function pae(bytes) {
  const header = 'DSSEv1 ' + Buffer.byteLength(TYPE) + ' ' + TYPE + ' ' + bytes.length + ' ';
  return Buffer.concat([Buffer.from(header, 'ascii'), bytes]);
}

function fail(step, detail = {}) { return { verdict: 'FAIL', step, ...detail }; }

// Both arguments are byte arrays. No trust resolution or receipt-supplied key selection.
export function verify(receipt, externalKey) {
  if (!(externalKey instanceof Uint8Array) || externalKey.length !== 32)
    return { verdict: 'INPUT_ERROR', step: null };
  if (!(receipt instanceof Uint8Array)) throw new TypeError('receipt must be octets');
  const key = Buffer.from(externalKey);
  let parseStep = 1;
  try {
    const envelope = parseObject(receipt);
    if (!members(envelope, ['schema','payload_b64','signature']) ||
        !members(envelope.signature, ['alg','sig'], 'key')) return fail(1);
    if (envelope.schema !== TYPE) return fail(2);
    const body = base64(envelope.payload_b64);
    if (body === null) return fail(3);
    parseStep = 4;
    const p = parseObject(body);
    parseStep = 5;
    if (!Buffer.from(canonical(p)).equals(body)) return fail(5);
    if (!payloadShape(p)) return fail(6);
    if (![p.model_id_commit, p.dataset_id_commit, ...(Object.hasOwn(p,'criteria_digest') ? [p.criteria_digest] : [])]
      .every(s => DIGEST.test(s))) return fail(7);
    const order = compareDecimals(p.score, p.threshold);
    const agrees = { '>': order > 0, '>=': order >= 0, '<': order < 0, '<=': order <= 0 };
    if (p.passed !== agrees[p.comparator]) return fail(8);
    const signature = envelope.signature;
    const sig = base64(signature.sig);
    if (signature.alg !== 'ed25519' || sig === null || sig.length !== 64) return fail(9);
    if (Object.hasOwn(signature, 'key') && signature.key !== key.toString('base64')) return fail(10);
    const failure = signatureFailure(key, sig, pae(body));
    return failure ? fail(11, failure) : { verdict: 'PASS', step: null };
  } catch (err) {
    if (err instanceof FormatError) return fail(parseStep);
    if (err instanceof LimitError || (err instanceof RangeError && /stack/i.test(err.message)))
      return { verdict: 'RESOURCE_LIMIT', step: null };
    throw err;
  }
}
