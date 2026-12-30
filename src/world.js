import { createProps } from 'madness-classics/scenery/gear/decor';
import { createLightshow } from 'madness-classics/scenery/lightshow.rocknroller';
import { buildTrack } from './circuit.js';
import { createGroundMeshes } from './ground.js';
import { createMachinery } from './machinery.js';
import { dressTrack } from './dressing.js';
import { dressScenery } from './scenery.js';

/**
 * A track, built and stood up in the stage, the way Rock 'n' Roller stands
 * up a venue: the venue's own meshes (the floors, the walls, the belts, the
 * ice and the mud, the lava), its props, its light rig and its machinery,
 * what is painted on the road, and the setting round it; the stage put in
 * the track's mood. `update(time, beat, focus)` runs it all, the rig's real
 * lights going to the fixtures nearest `focus` ([x, y, z]).
 */
export function createWorld(GFX, stage, def) {
  const track = buildTrack(def);
  const group = new GFX.Group();
  group.name = 'world';
  // The ground laid smooth along the line, not the venue's tiles (see surface.js, ground.js).
  const meshes = createGroundMeshes(GFX, track);
  const props = createProps(GFX, track.venue);
  const show = createLightshow(GFX, track.venue);
  const machinery = createMachinery(GFX, track.venue, track.world);
  group.add(meshes.group, props.group, show.group, machinery.group);
  stage.scene.add(group);
  const dressing = dressTrack(GFX, group, track);
  const scenery = dressScenery(GFX, group, track);
  if (def.mood) stage.setMood(def.mood);
  const tempo = def.music?.tempo ?? 128;
  return {
    track, group, meshes, props, show, machinery, dressing, scenery,
    /** The beat at `time`, if the music hasn't one of its own. */
    beatAt: (time) => (time * tempo) / 60,
    update(time, beat = (time * tempo) / 60, focus = [track.cols / 2, 0, track.rows / 2], { flashing = true } = {}) {
      machinery.update(time);
      show.update({ time, beat, rock: focus, lights: stage.fixtureLights ?? [], flashing });
      props.update(time, beat);
      meshes.update(time);
      dressing.update(time);
    },
    dispose() {
      stage.scene.remove(group);
    },
  };
}
