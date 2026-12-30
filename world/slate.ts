import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type MeshStandardMaterialParameters } from 'three';

type Pen = CanvasRenderingContext2D;
export const POSTER = "'Dela Gothic One', sans-serif", TALK = "'Gabarito Variable', 'Gabarito', sans-serif";

interface Room { x: number; y: number; wide: number; high: number; rows?: number; big: number; small: number; fill: string; font?: string; weight?: number }

/** Breaks a text into lines that are not wider than this. A word that is too long stands alone. */
const wrap = (pen: Pen, text: string, wide: number) => text.split(/\s+/).filter(Boolean).reduce<string[]>((lines, word) => {
  const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
  if (lines.length && pen.measureText(longer).width <= wide) lines[lines.length - 1] = longer; else lines.push(word);
  return lines;
}, []);
/** Takes letters away until it fits, and says that something is missing. */
const cut = (pen: Pen, text: string, wide: number) => {
  let short = text;
  while (short.length > 1 && pen.measureText(`${short}...`).width > wide) short = short.slice(0, -1).trimEnd();
  return `${short}...`;
};

/** Writes in the middle of a box, as big as it fits. What is still too long at the smallest size is cut. */
export const write = (pen: Pen, text: string, { x, y, wide, high, rows = 1, big, small, fill, font = POSTER, weight = 400 }: Room) => {
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = fill;
  let size = big, lines: string[] = [];
  for (; ; size = Math.max(small, size - 2)) {
    pen.font = `${weight} ${size}px ${font}`;
    lines = wrap(pen, text, wide);
    if (size <= small || (lines.length <= rows && lines.length * size * 1.08 <= high && lines.every((line) => pen.measureText(line).width <= wide))) break;
  }
  if (lines.length > rows) lines = [...lines.slice(0, rows - 1), lines.slice(rows - 1).join(' ')];
  lines.map((line) => (pen.measureText(line).width > wide ? cut(pen, line, wide) : line)).forEach((line, i) => pen.fillText(line, x, y + (i - (lines.length - 1) / 2) * size * 1.08 + size * 0.04));
};

/** A board with its own small picture. It is painted again only when it has something new to say, so it costs nothing the rest of the time. */
export class Slate {
  readonly mesh: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private pen: Pen;
  private picture: CanvasTexture;
  private now: string | null = null;

  constructor(wide: number, high: number, private across: number, private paint: (pen: Pen, wide: number, high: number, words: string[]) => void, more: MeshStandardMaterialParameters = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = across;
    canvas.height = Math.round((across * high) / wide);
    this.pen = canvas.getContext('2d')!;
    this.picture = new CanvasTexture(canvas);
    this.picture.colorSpace = SRGBColorSpace;
    this.picture.anisotropy = 4;
    this.mesh = new Mesh(new PlaneGeometry(wide, high), new MeshStandardMaterial({ map: this.picture, roughness: 0.7, emissive: '#ffffff', emissiveMap: this.picture, emissiveIntensity: 0.1, ...more }));
  }

  /** True when it had to be painted. */
  say(...words: string[]) {
    const next = words.join('\n');
    if (next === this.now) return false;
    this.now = next;
    const { pen, across } = this, high = pen.canvas.height;
    pen.clearRect(0, 0, across, high);
    pen.save();
    this.paint(pen, across, high, words);
    pen.restore();
    this.picture.needsUpdate = true;
    return true;
  }
}
