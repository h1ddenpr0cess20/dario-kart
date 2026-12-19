/**
 * Baked people, as files: a driver's mesh (`models/model` `bake`) packed into
 * one binary — a JSON header, then every typed array it holds, measure and
 * all — so the game can fetch the eight of them rather than sculpt them at
 * startup. `pack` is the bake script's; `unpack` the game's.
 */

const TYPES = { Float32Array, Uint8Array, Uint16Array, Uint32Array, Int32Array, Float64Array };

/** A bake as an ArrayBuffer. */
export function pack(baked) {
  const arrays = [];
  const walk = (v) => {
    if (ArrayBuffer.isView(v)) { arrays.push(v); return { $a: arrays.length - 1, $t: v.constructor.name }; }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const tree = walk(baked);
  let offset = 0;
  const at = arrays.map((a) => { offset = Math.ceil(offset / 8) * 8; const o = offset; offset += a.byteLength; return o; });
  const header = new TextEncoder().encode(JSON.stringify({ tree, at, lengths: arrays.map((a) => a.length) }));
  const start = Math.ceil((4 + header.length) / 8) * 8;
  const out = new Uint8Array(start + offset);
  new DataView(out.buffer).setUint32(0, header.length, true);
  out.set(header, 4);
  arrays.forEach((a, i) => out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), start + at[i]));
  return out.buffer;
}

/** An ArrayBuffer from `pack` as the bake it was. */
export function unpack(buffer) {
  const n = new DataView(buffer).getUint32(0, true);
  const { tree, at, lengths } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)));
  const start = Math.ceil((4 + n) / 8) * 8;
  const walk = (v) => {
    if (v && typeof v === 'object' && '$a' in v) return new TYPES[v.$t](buffer, start + at[v.$a], lengths[v.$a]);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(tree);
}
