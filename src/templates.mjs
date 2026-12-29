// The vocabulary a figure pack can pick from. Nothing in here knows a character:
// any figure may use any motion, any desk prop and any chair.

/** Thirteen summoning motions. `at` is where the helper ends up, `needs` which hand gesture
 * the lead makes. The choreography lives in bay-motion.mjs and bay-accents.mjs. */
export const MOTIONS = {
  sail: { zh: '扬帆', en: 'Sail', at: 'floor', about: 'A hull unrolls low, cuts a bow wake and turns stern-first for home.' },
  cloud: { zh: '聚云', en: 'Cloud', at: 'air', about: 'Puffs gather around the helper, a spiral on the way home.' },
  drum: { zh: '弹跳', en: 'Drum', at: 'floor', about: 'Three bounces, a beat on the floor, a roll back.' },
  sonar: { zh: '滑翔', en: 'Sonar', at: 'floor', about: 'A banked glide with rings of sound.' },
  ember: { zh: '火种', en: 'Ember', at: 'floor', about: 'Spat out as a spark, swells to a flame, drawn back in.' },
  claw: { zh: '横移', en: 'Claw', at: 'floor', about: 'Unfolds on contact, scuttles sideways in three steps.' },
  orbit: { zh: '展环', en: 'Orbit', at: 'floor', about: 'A flat badge opens into a free-standing instrument.' },
  thread: { zh: '抛线', en: 'Thread', at: 'floor', about: 'Jumps along a thin line, crouches, is reeled in.' },
  bubble: { zh: '气泡', en: 'Bubble', at: 'air', about: 'Blown out as a bubble, drifts and pulses.' },
  ink: { zh: '墨池', en: 'Ink', at: 'floor', about: 'A drop lands, the helper rises out of the pool.' },
  paper: { zh: '折纸', en: 'Paper', at: 'floor', about: 'A sheet glides over and folds itself into the helper.' },
  echo: { zh: '倒挂', en: 'Echo', at: 'air', about: 'Flies up, turns upside down to listen, flips home.' },
  freight: { zh: '装运', en: 'Freight', at: 'floor', about: 'Drops heavily, rolls out with a parcel, reverses home.' },
}

/** What stands on the desk. */
export const DESKS = {
  bars: { zh: '数据柱', en: 'Bar chart' },
  parcel: { zh: '包裹', en: 'Parcel' },
  microphone: { zh: '话筒', en: 'Microphone' },
  camera: { zh: '摄影机', en: 'Film camera' },
  books: { zh: '书堆', en: 'Books' },
  server: { zh: '服务器', en: 'Server' },
  brushes: { zh: '画笔筒', en: 'Brushes' },
  globe: { zh: '星球仪', en: 'Globe' },
  arm: { zh: '机械臂', en: 'Robot arm' },
}

/** Chair shapes, in the order the room builds them. */
export const SEATS = {
  captain: { zh: '船长椅', en: 'Captain chair', chair: 0 },
  workshop: { zh: '工坊椅', en: 'Workshop chair', chair: 1 },
  studio: { zh: '工作椅', en: 'Studio chair', chair: 2 },
  lounge: { zh: '圆背椅', en: 'Lounge chair', chair: 3 },
  ring: { zh: '环形坐垫', en: 'Ring seat', chair: 4 },
  lily: { zh: '荷叶凳', en: 'Lily stool', chair: 5 },
}

const legs = ['FootL', 'FootR']
/** How a skeleton moves. `needs` are bones that must exist, `may` are bones that move when
 * they exist, `drop` is how far the hull is lifted onto the chair. */
export const RIGS = {
  animal: {
    about: 'A standing animal friend. The usual choice for a lead.',
    needs: ['Hull', 'PawL', 'PawR'],
    may: ['Face', ...legs, 'Tail', 'Crest', 'Pennant', 'Bulb', 'Steam', 'Lens', 'Shutter', 'Token', 'Reel'],
    gaits: ['walk', 'hop', 'wings', 'swim', 'crawl', 'carry'],
  },
  buddy: {
    about: 'A small round friend that sits on a raised cushion.',
    needs: ['Hull', 'PawL', 'PawR'],
    may: ['Face', ...legs, 'WingL', 'WingR', 'Tail', 'Crest', 'Bulb', 'Prop', 'Cursor', 'Steam'],
    gaits: ['march', 'trot', 'levitate', 'scuttle', 'flutter', 'glide', 'hover', 'soar'],
  },
  helper: {
    about: 'A summoned helper.',
    needs: ['Hull', 'PawL', 'PawR'],
    may: ['Face', ...legs, 'Crown', 'Crest', 'Pennant', 'Tail', 'Fire', 'TrackL', 'TrackR', 'EarL', 'EarR', 'JawL', 'JawR', 'SensorL', 'SensorR', 'Bubble', 'Brush', 'Veil0-5', 'Tentacle0-5', 'RingA', 'RingB', 'Needle', 'DrumFace'],
    gaits: ['bounce', 'cloud', 'ray', 'jelly', 'bat', 'paper', 'sail', 'orbit', 'drum', 'crab', 'flame', 'tentacles', 'tracks', 'tripod'],
  },
  humanoid: {
    about: 'Arms, legs and a spine of its own. Types with both hands.',
    needs: ['Hull', 'Rib', 'Face', ...['Hip', 'Knee', 'Foot', 'Sleeve', 'Elbow', 'Paw'].flatMap((b) => [b + 'L', b + 'R'])],
    may: ['Cape', 'Hem', 'Ribbon', 'Hammer', 'Shield', 'Token', 'Reel', 'GripL', 'GripR'],
    gaits: ['walk'],
    styles: ['caster', 'mallet', 'rod', 'mage', 'heavy', 'disc', 'guard', 'crown', 'twin', 'gauntlet', 'palm'],
  },
  walker: {
    about: 'A Mixamo-style skeleton that borrows the shared walk cycle.',
    needs: ['Hips', 'LeftFoot', 'RightFoot', 'LeftHand', 'RightHand'],
    may: [],
    gaits: ['walk'],
  },
}

/** Gaits that never touch the floor. */
export const FLOATS = new Set(['swim', 'levitate', 'glide', 'hover', 'flutter', 'soar', 'cloud', 'ray', 'jelly', 'bat', 'paper', 'sail', 'orbit'])

/** Limits of `npm run figure:check`. Over `good` is a remark, over `most` is a failure. */
export const LIMITS = {
  lead: { height: [1, 3], triangles: { good: 30000, most: 80000 }, bytes: { good: 400e3, most: 2e6 } },
  helper: { height: [0.6, 1.3], triangles: { good: 15000, most: 45000 }, bytes: { good: 200e3, most: 1e6 } },
  portrait: { side: { good: 512, most: 1024 }, bytes: { good: 60e3, most: 400e3 } },
  /** A helper next to its lead, by height. */
  ratio: 0.9,
  /** How far the lowest vertex may be from y = 0, in shares of the model's height. The office
   * lowers a model onto the floor itself, so a floating one only has to be close. */
  ground: { good: 0.05, most: 0.12, floating: 0.35 },
}
