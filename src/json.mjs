/** I-JSON ingestion and RFC 8785 serialization, including values before schema validation. */
export class FormatError extends Error {}
export class LimitError extends Error {}
export const MAX_BYTES = 4 * 1024 * 1024;
export const MAX_DEPTH = 128;
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function scalarString(value) {
  for (const ch of value) {
    const cp = ch.codePointAt(0);
    if ((cp >= 0xd800 && cp <= 0xdfff) || (cp >= 0xfdd0 && cp <= 0xfdef) ||
        (cp & 0xffff) >= 0xfffe) throw new FormatError('I-JSON string');
  }
  return value;
}

export function parseObject(bytes) {
  if (bytes.length > MAX_BYTES) throw new LimitError('byte limit');
  let input;
  try { input = decoder.decode(bytes); }
  catch (err) { if (err instanceof TypeError) throw new FormatError('UTF-8'); throw err; }
  let pos = 0;
  const whitespace = /[\x20\t\r\n]*/y;
  const quoted = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
  const simple = /true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;

  function take(pattern) {
    pattern.lastIndex = pos;
    const match = pattern.exec(input);
    if (!match) throw new FormatError('JSON syntax');
    pos = pattern.lastIndex;
    return match[0];
  }
  function readString() { return scalarString(JSON.parse(take(quoted))); }
  function value(depth) {
    take(whitespace);
    const lead = input[pos];
    if (lead === '"') return readString();
    if (lead !== '{' && lead !== '[') return JSON.parse(take(simple));
    if (depth > MAX_DEPTH) throw new LimitError('nesting limit');
    const object = lead === '{';
    const container = object ? Object.create(null) : [];
    const end = object ? '}' : ']';
    pos++;
    take(whitespace);
    if (input[pos] === end) { pos++; return container; }
    while (true) {
      if (object) {
        const name = readString();
        if (Object.hasOwn(container, name)) throw new FormatError('duplicate member');
        take(whitespace);
        if (input[pos++] !== ':') throw new FormatError('expected colon');
        container[name] = value(depth + 1);
      } else {
        container.push(value(depth + 1));
      }
      take(whitespace);
      const next = input[pos++];
      if (next === end) return container;
      if (next !== ',') throw new FormatError('expected comma');
      take(whitespace);
    }
  }
  const out = value(1);
  take(whitespace);
  if (pos !== input.length || !isObject(out)) throw new FormatError('expected one object');
  return out;
}

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (isObject(value)) {
    // Emit members directly. JS object enumeration reorders integer-like names.
    return '{' + Object.keys(value).sort().map(
      key => JSON.stringify(key) + ':' + canonical(value[key])
    ).join(',') + '}';
  }
  if (typeof value === 'number' && !Number.isFinite(value)) throw new FormatError('nonfinite');
  return JSON.stringify(value);
}
