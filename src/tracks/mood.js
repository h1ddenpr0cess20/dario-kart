import { paintSky } from 'madness-classics/textures/skies/horizons';
import { paintRoom } from 'madness-classics/textures/rooms/venue';

/**
 * A mood of our own, in the shape `stage.setMood` takes: the light (a
 * hemisphere and a key), the sky and the room the chrome reflects, and the
 * film it is shot on.
 */
export const mood = ({ name, hemi, key, sky, room, film = null, fog = null }) => {
  const m = {
    name,
    light: { hemisphere: { sky: hemi[0], ground: hemi[1], intensity: hemi[2] }, key: { color: key[0], intensity: key[1] } },
    sky, room, film, fog,
  };
  m.paintSky = (o) => paintSky({ ...m.sky, ...o });
  m.paintRoom = (o) => paintRoom({ ...m.room, ...o });
  return m;
};

/** A vignette round the picture, `k` dark at the corners. */
export const vignette = (k = 0.35, tint = '0,0,0') => `radial-gradient(ellipse at center, transparent 58%, rgba(${tint},${k}) 100%)`;
