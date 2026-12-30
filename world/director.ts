import { MathUtils, PerspectiveCamera, Vector3 } from 'three';

/** Where the camera stands, said in words a film maker would use. */
export interface Frame {
  /** What we look at. */
  at: Vector3;
  /** Around the subject: 0 looks at its front (from the south), in radians. */
  yaw: number;
  /** Above the subject, in radians. */
  pitch: number;
  /** Lens, up and down, in degrees. */
  lens: number;
  /** How much of the world fits from top to bottom on a wide screen. */
  high: number;
  /** How much of the world fits from left to right on a tall screen. */
  across: number;
  /** Where the subject sits on a wide and a tall screen, 0 to 1 from the top left. */
  wide: [number, number];
  tall: [number, number];
  /** How wide and high the whole subject is from here. With this, all of it stays in the part of the screen that no words cover. */
  whole?: [number, number];
  /** No further away than this, because something stands behind the camera. The lens gets wider instead. */
  most?: number;
  /** On the way to another shot, 0 to 1. */
  toward?: { frame: Frame; part: number };
}

/** The part of the screen without words on it, 0 to 1 from the top left. */
export interface Free { left: number; top: number; right: number; bottom: number }
export const ALL: Free = { left: 0, top: 0, right: 1, bottom: 1 };

export interface Pose { at: Vector3; yaw: number; pitch: number; lens: number; far: number; x: number; y: number }

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = MathUtils.lerp;
const turn = (from: number, to: number, t: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;

/** Works out the distance that gives a shot its framing on this screen. */
export const poseFor = (shot: Frame, aspect: number, free: Free = ALL): Pose => {
  const { toward, ...here } = shot;
  if (toward && toward.part > 0) return between(poseFor(here, aspect, free), poseFor(toward.frame, aspect, free), toward.part);
  const tall = aspect < 1;
  const lens = tall ? Math.min(46, shot.lens * 1.35) : shot.lens;
  const half = Math.tan(MathUtils.degToRad(lens) / 2);
  // A very wide or nearly square window still has to show the whole subject.
  const far = tall ? shot.across / (2 * half * aspect) : Math.max(shot.high / (2 * half), (shot.high * 1.25) / (2 * half * aspect));
  const [x, y] = tall ? shot.tall : shot.wide;
  if (shot.whole) {
    const [wide, high] = [Math.max(0.2, free.right - free.left), Math.max(0.2, free.bottom - free.top)];
    const fits = Math.max(shot.whole[0] / (2 * half * aspect * wide), shot.whole[1] / (2 * half * high), (shot.high * 0.72) / (2 * half));
    return { at: shot.at.clone(), yaw: shot.yaw, pitch: shot.pitch, lens, far: fits, x: (free.left + free.right) / 2, y: (free.top + free.bottom) / 2 };
  }
  if (shot.most && far > shot.most) return { at: shot.at.clone(), yaw: shot.yaw, pitch: shot.pitch, lens: Math.min(90, MathUtils.radToDeg(2 * Math.atan((half * far) / shot.most))), far: shot.most, x, y };
  return { at: shot.at.clone(), yaw: shot.yaw, pitch: shot.pitch, lens, far, x, y };
};

const between = (from: Pose, to: Pose, t: number): Pose => ({
  at: from.at.clone().lerp(to.at, t), yaw: turn(from.yaw, to.yaw, t), pitch: mix(from.pitch, to.pitch, t), lens: mix(from.lens, to.lens, t),
  // Distances feel even when they grow by parts, not by steps.
  far: Math.exp(mix(Math.log(from.far), Math.log(to.far), t)), x: mix(from.x, to.x, t), y: mix(from.y, to.y, t),
});

/** Flies the camera from shot to shot, follows, and shakes when something hits. */
export class Director {
  readonly camera = new PerspectiveCamera(30, 1, 0.08, 260);
  private from: Pose | null = null;
  private to: Pose | null = null;
  private now: Pose | null = null;
  private part = 1;
  private long = 0.9;
  private shaking = 0;
  private push = new Vector3();
  /** Leans a little with the pointer, so the world feels deep. */
  lean = { x: 0, y: 0 };
  private leaning = { x: 0, y: 0 };
  still = false;

  /** `seconds` 0 is a cut. */
  go(pose: Pose, seconds = 0.9) {
    this.to = pose;
    if (!this.now || seconds <= 0 || this.still) { this.now = copy(pose); this.part = 1; return; }
    this.from = copy(this.now);
    this.part = 0;
    this.long = seconds;
  }

  /** The shot moves with its subject. A flight that is still going on ends up at the new spot. */
  follow(pose: Pose, dt: number, speed = 5) {
    this.to = pose;
    if (this.part < 1 || !this.now) return;
    const t = 1 - Math.exp(-speed * dt);
    this.now.at.lerp(pose.at, t);
    this.now.yaw = turn(this.now.yaw, pose.yaw, t);
    this.now.pitch = mix(this.now.pitch, pose.pitch, t);
    this.now.lens = mix(this.now.lens, pose.lens, t);
    this.now.far = mix(this.now.far, pose.far, t);
    this.now.x = mix(this.now.x, pose.x, t);
    this.now.y = mix(this.now.y, pose.y, t);
  }

  get flying() { return this.part < 1; }
  shake(hard: number) { if (!this.still) this.shaking = Math.min(1, this.shaking + hard); }
  get pose() { return this.now; }

  update(dt: number, time: number, width: number, height: number) {
    if (!this.now) return;
    if (this.part < 1 && this.from && this.to) {
      this.part = Math.min(1, this.part + dt / this.long);
      const t = ease(this.part);
      this.now = between(this.from, this.to, t);
    }
    const { at, lens, far, x, y } = this.now;
    this.leaning.x = mix(this.leaning.x, this.still ? 0 : this.lean.x, 1 - Math.exp(-3 * dt));
    this.leaning.y = mix(this.leaning.y, this.still ? 0 : this.lean.y, 1 - Math.exp(-3 * dt));
    const yaw = this.now.yaw + this.leaning.x * 0.05;
    const pitch = MathUtils.clamp(this.now.pitch + this.leaning.y * 0.03, 0.01, 1.5);
    const { camera } = this;
    camera.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * far, at.y + Math.sin(pitch) * far, at.z + Math.cos(yaw) * Math.cos(pitch) * far);
    this.shaking *= Math.exp(-6 * dt);
    if (this.shaking > 0.002) camera.position.add(this.push.set(Math.sin(time * 71), Math.sin(time * 83 + 1), 0).multiplyScalar(this.shaking * far * 0.012));
    camera.lookAt(at);
    camera.fov = lens;
    camera.aspect = width / height;
    camera.near = Math.max(0.03, far * 0.04);
    camera.setViewOffset(width, height, (0.5 - x) * width, (0.5 - y) * height, width, height);
    camera.updateMatrixWorld();
  }
}
const copy = (pose: Pose): Pose => ({ ...pose, at: pose.at.clone() });
