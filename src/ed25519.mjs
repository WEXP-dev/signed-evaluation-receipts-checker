import { createHash } from 'node:crypto';

const P = (1n << 255n) - 19n;
const L = (1n << 252n) + 27742317777372353535851937790883648493n;
const mod = n => (n % P + P) % P;

function power(base, exponent) {
  let out = 1n;
  base = mod(base);
  while (exponent > 0n) {
    if (exponent & 1n) out = mod(out * base);
    base = mod(base * base);
    exponent >>= 1n;
  }
  return out;
}

const D = mod(-121665n * power(121666n, P - 2n));
const SQRT_MINUS_ONE = power(2n, (P - 1n) / 4n);
const IDENTITY = [0n, 1n, 1n, 0n];

function littleEndian(bytes) {
  let n = 0n;
  for (let i = bytes.length - 1; i >= 0; --i) n = (n << 8n) + BigInt(bytes[i]);
  return n;
}

function decode(bytes) {
  const code = littleEndian(bytes);
  const y = code & ((1n << 255n) - 1n);
  const sign = code >> 255n;
  if (y >= P) return null;
  const yy = mod(y * y);
  const u = mod(yy - 1n), v = mod(D * yy + 1n);
  if (v === 0n) return null;
  const xx = mod(u * power(v, P - 2n));
  let x = power(xx, (P + 3n) / 8n);
  if (mod(x * x) !== xx) x = mod(x * SQRT_MINUS_ONE);
  if (mod(x * x) !== xx || (x === 0n && sign === 1n)) return null;
  if ((x & 1n) !== sign) x = P - x;
  return [x, y, 1n, mod(x * y)];
}

const BASE = decode(Buffer.from('58' + '66'.repeat(31), 'hex'));

// Extended Edwards coordinates (X,Y,Z,T), RFC 8032 §5.1.4.
function add([x1,y1,z1,t1], [x2,y2,z2,t2]) {
  const a = mod((y1 - x1) * (y2 - x2)), b = mod((y1 + x1) * (y2 + x2));
  const c = mod(2n * D * t1 * t2), d = mod(2n * z1 * z2);
  const e = b - a, f = d - c, g = d + c, h = b + a;
  return [mod(e*f), mod(g*h), mod(f*g), mod(e*h)];
}

function multiply(scalar, point) {
  let result = IDENTITY;
  while (scalar > 0n) {
    if (scalar & 1n) result = add(result, point);
    point = add(point, point);
    scalar >>= 1n;
  }
  return result;
}

function equal([x1,y1,z1], [x2,y2,z2]) {
  return mod(x1*z2 - x2*z1) === 0n && mod(y1*z2 - y2*z1) === 0n;
}

function exactOrder(point) {
  return !equal(point, IDENTITY) && equal(multiply(L, point), IDENTITY);
}

// Public inputs only. Return the first diagnostic defined in §4.4.
export function signatureFailure(key, sig, message) {
  const encodedR = sig.subarray(0, 32);
  const a = decode(key);
  if (a === null) return { rule: 1, point: 'key' };
  const r = decode(encodedR);
  if (r === null) return { rule: 1, point: 'R' };
  if (!exactOrder(a)) return { rule: 2, point: 'key' };
  if (!exactOrder(r)) return { rule: 2, point: 'R' };
  const s = littleEndian(sig.subarray(32));
  if (s >= L) return { rule: 3 };
  const digest = createHash('sha512').update(encodedR).update(key).update(message).digest();
  const k = littleEndian(digest) % L;
  return equal(multiply(s, BASE), add(r, multiply(k, a))) ? null : { rule: 4 };
}
