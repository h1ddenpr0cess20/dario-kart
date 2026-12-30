import { beltTexture, floorTexture, wallTexture } from 'madness-classics/textures/venue';
import { createLavaSurface } from 'madness-engine/textures/lavapit';

/**
 * The smooth ground (surface.js) on screen: the road and the run-off in
 * their floors' textures, the walls in theirs, the lava as the venue kit's
 * own lava, the ice glassy, the mud wet; and the boost belts, which lie in
 * rectangles on the straights, from the venue's own belts. `update(time)`
 * runs the belts and the lava.
 */

const FLOOR = {
  concrete: { roughness: 0.85, clearcoat: 0.08, bump: 2.0 },
  plate: { roughness: 0.42, metalness: 0.6, bump: 2.8 },
  grass: { roughness: 0.96, bump: 2.4 },
  panels: { roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12, bump: 0.9 },
  mud: { roughness: 0.75, clearcoat: 0.3, bump: 3.0 },
  asphalt: { roughness: 0.45, clearcoat: 0.85, clearcoatRoughness: 0.1, bump: 1.6 },
  dirt: { roughness: 0.95, bump: 2.6 },
  grate: { roughness: 0.4, metalness: 0.7, bump: 3.2 },
  cobble: { roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.25, bump: 3.4 },
  sand: { roughness: 0.95, bump: 1.8 },
  marble: { roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.08, bump: 0.3 },
  scree: { roughness: 0.9, bump: 3.6 },
  checker: { roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.35, bump: 0.8 },
};
const WALL = {
  brick: { bump: 2.5 }, posters: { bump: 2.5 }, corrugated: { bump: 3, metalness: 0.5, roughness: 0.55 }, block: { bump: 2 },
  stone: { bump: 3 }, sandstone: { bump: 3, roughness: 0.95 }, cliff: { bump: 4.5, roughness: 0.95 }, hedge: { bump: 4, roughness: 1 },
  stucco: { bump: 2.2 }, hull: { bump: 2, metalness: 0.55, roughness: 0.45 }, timber: { bump: 3.5, roughness: 0.8 },
};

export function createGroundMeshes(GFX, track) {
  const group = new GFX.Group();
  group.name = 'ground';
  const geometry = (p, lift = 0) => {
    const g = new GFX.BufferGeometry();
    let pos = p.position;
    if (lift) { pos = pos.slice(); for (let i = 1; i < pos.length; i += 3) pos[i] += lift; }
    g.setAttribute('position', new GFX.BufferAttribute(pos, 3));
    g.setAttribute('normal', new GFX.BufferAttribute(p.normal, 3));
    g.setAttribute('color', new GFX.BufferAttribute(p.color, 3));
    g.setAttribute('uv', new GFX.BufferAttribute(p.uv, 2));
    g.computeBoundingSphere();
    return g;
  };
  const add = (mesh, shadow = true) => {
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const floor = (name, p) => {
    if (!p.position.length) return;
    const tex = floorTexture(GFX, name);
    const f = FLOOR[name] ?? FLOOR.concrete;
    add(new GFX.Mesh(geometry(p), new GFX.MeshPhysicalMaterial({
      name: `ground-${name}`, vertexColors: true, map: tex.map, bumpMap: tex.bump, bumpScale: f.bump,
      roughness: f.roughness, metalness: f.metalness ?? 0, clearcoat: f.clearcoat ?? 0, clearcoatRoughness: f.clearcoatRoughness ?? 0.5,
    })), false);
  };
  const { ground } = track;
  for (const [name, p] of Object.entries(ground.road)) floor(name, p);
  for (const [name, p] of Object.entries(ground.runoff)) floor(name, p);
  for (const [name, p] of Object.entries(ground.wall)) {
    if (!p.position.length) continue;
    const tex = wallTexture(GFX, name);
    const w = WALL[name] ?? WALL.brick;
    add(new GFX.Mesh(geometry(p), new GFX.MeshStandardMaterial({
      name: `ground-wall-${name}`, vertexColors: true, map: tex.map, bumpMap: tex.bump, bumpScale: w.bump,
      roughness: w.roughness ?? 0.9, metalness: w.metalness ?? 0,
    })));
  }
  if (ground.bank.position.length) {
    add(new GFX.Mesh(geometry(ground.bank), new GFX.MeshStandardMaterial({ name: 'ground-bank', vertexColors: true, roughness: 0.9, side: GFX.DoubleSide })));
  }
  if (ground.mud.position.length) {
    const tex = floorTexture(GFX, track.def.look?.sticky ?? 'mud');
    add(new GFX.Mesh(geometry(ground.mud), new GFX.MeshPhysicalMaterial({
      name: 'ground-mud', vertexColors: true, map: tex.map, bumpMap: tex.bump, bumpScale: 3, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12,
    })), false);
  }
  if (ground.ice.position.length) {
    add(new GFX.Mesh(geometry(ground.ice), new GFX.MeshPhysicalMaterial({
      name: 'ground-ice', vertexColors: true, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, metalness: 0.05, transparent: true, opacity: 0.85,
    })), false);
  }
  // The belts, as the venue laid them (rectangles on the straights), a hair over the road.
  let beltMap = null;
  if (track.built.belts.position.length) {
    const tex = beltTexture(GFX);
    beltMap = tex.map;
    add(new GFX.Mesh(geometry(track.built.belts, 0.015), new GFX.MeshStandardMaterial({
      name: 'ground-belt', vertexColors: true, map: tex.map, roughness: 0.6, metalness: 0.2, emissive: new GFX.Color(track.def.palette.boost ?? '#ffa21e'), emissiveIntensity: 0.35, emissiveMap: tex.map,
    })), false);
  }
  let lava = null;
  if (ground.lava.position.length) {
    lava = createLavaSurface(GFX, geometry(ground.lava), { hue: track.def.palette.zapHue ?? 0 });
    group.add(lava.mesh);
  }
  return {
    group,
    update(time) {
      if (beltMap) beltMap.offset.y = -((time * 3.4 * 0.5) % 1);
      lava?.update(time);
    },
  };
}
