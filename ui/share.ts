'use client';

import { FAMILIES } from '@/game/mission';
import { clock, works, type Play } from '@/game/play';
import { oneMonthLater, readSkills, stars } from '@/game/score';
import type { FamilyId, Mission } from '@/game/types';
import { recipeOf, SHAPES, type Outline, type Recipe } from '@/world/recipe';

import { BUGS } from './bugs';

import { bugOf } from './play/kit';

/** What a bug is called. Nobody may read this before the power cut is over. */
export const BUG_NAMES: Record<string, string> = Object.fromEntries(Object.entries(BUGS).map(([cause, { name }]) => [cause, name]));

/** How many bugs there are to catch. */
export const ALL_BUGS = Object.keys(BUGS).length;

const INK = '#071d26', PAPER = '#fff6e0', SUN = '#ffc83d', TOMATO = '#e4503a', WHITE = '#fffbe8';
const SPECIES: Record<FamilyId, { main: string; dark: string; light: string }> = {
  twice: { main: '#ff5fa2', dark: '#b3246a', light: '#ffc2dc' },
  'last-one': { main: '#b9e82f', dark: '#55800f', light: '#ecffb0' },
  'wrong-day': { main: '#8f6bff', dark: '#4326a8', light: '#d9ccff' },
  'bad-count': { main: '#35d6f2', dark: '#0d6f94', light: '#c8f6ff' },
  case: { main: '#ff9a3d', dark: '#a8480c', light: '#ffe0bf' },
};

type Pen = CanvasRenderingContext2D;
type Spot = [number, number];

/** Flat shapes with an ink line around them. One unit is as tall as a bug, up is up. */
const shapes = (pen: Pen) => {
  const line = 0.036;
  const ink = () => { pen.lineWidth = line; pen.strokeStyle = INK; pen.lineJoin = 'round'; pen.lineCap = 'round'; pen.stroke(); };
  const ball = (x: number, y: number, rx: number, ry: number, color: string, turn = 0, edge = true) => {
    pen.beginPath();
    pen.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    pen.fillStyle = color;
    pen.fill();
    if (edge) ink();
  };
  const shape = (spots: Spot[], color: string, edge = true) => {
    pen.beginPath();
    spots.forEach(([x, y], n) => (n ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.closePath();
    pen.fillStyle = color;
    pen.fill();
    if (edge) ink();
  };
  /** A soft tube through a few spots. */
  const tube = (spots: Spot[], thick: number, color: string) => {
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    for (const [width, paint] of [[thick * 2 + line * 1.9, INK], [thick * 2, color]] as const) {
      pen.beginPath();
      pen.moveTo(...spots[0]);
      for (let n = 1; n < spots.length - 1; n++) {
        const [a, b] = [spots[n], spots[n + 1]];
        const last = n === spots.length - 2;
        pen.quadraticCurveTo(a[0], a[1], last ? b[0] : (a[0] + b[0]) / 2, last ? b[1] : (a[1] + b[1]) / 2);
      }
      if (spots.length === 2) pen.lineTo(...spots[1]);
      pen.lineWidth = width;
      pen.strokeStyle = paint;
      pen.stroke();
    }
  };
  const arc = (x: number, y: number, r: number, from: number, to: number, thick = 0.028, color = INK) => {
    pen.beginPath();
    pen.arc(x, y, r, from, to);
    pen.lineWidth = thick;
    pen.lineCap = 'round';
    pen.strokeStyle = color;
    pen.stroke();
  };
  /** `lid` 0 is wide open, 1 is asleep. */
  const eye = (x: number, y: number, r: number, look: Spot = [0.3, -0.2], lid = 0, skin = '#000') => {
    ball(x, y, r, r, WHITE);
    ball(x + look[0] * r, y + look[1] * r, r * 0.52, r * 0.52, INK, 0, false);
    ball(x + look[0] * r + r * 0.2, y + look[1] * r + r * 0.22, r * 0.17, r * 0.17, '#fff', 0, false);
    if (lid <= 0) return;
    pen.save();
    pen.beginPath();
    pen.ellipse(x, y, r, r, 0, 0, Math.PI * 2);
    pen.clip();
    pen.fillStyle = skin;
    pen.fillRect(x - r, y + r - 2 * r * lid, r * 2, r * 2);
    pen.beginPath();
    pen.moveTo(x - r, y + r - 2 * r * lid);
    pen.lineTo(x + r, y + r - 2 * r * lid);
    ink();
    pen.restore();
    pen.beginPath();
    pen.ellipse(x, y, r, r, 0, 0, Math.PI * 2);
    ink();
  };
  /** The same thing, turned around a spot. */
  const turned = (x: number, y: number, by: number, draw: () => void) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(by);
    draw();
    pen.restore();
  };
  return { ball, shape, tube, arc, eye, turned };
};

/** Two balls that do everything twice. */
const doubles = (pen: Pen, lids: Spot) => {
  const { ball, tube, eye } = shapes(pen);
  const { main, dark, light } = SPECIES.twice;
  for (const side of [-1, 1]) {
    tube([[side * 0.1, 0.15], [side * 0.1, 0.05]], 0.034, dark);
    tube([[side * 0.24, 0.15], [side * 0.24, 0.05]], 0.034, dark);
  }
  for (const side of [1, -1]) {
    ball(side * 0.16, 0.29, 0.2, 0.2, main);
    ball(side * 0.17, 0.2, 0.11, 0.08, light, 0, false);
    eye(side * 0.16, 0.36, 0.088, [side < 0 ? 0.32 : 0.1, 0.08], lids[side < 0 ? 0 : 1], '#e0408a');
  }
};
const DRAW: Record<string, (pen: Pen) => void> = {
  'lost-answer': (pen) => {
    const { ball, shape, tube, turned } = shapes(pen);
    tube([[-0.18, 0.46], [-0.2, 0.68], [-0.36, 0.72], [-0.41, 0.58]], 0.018, SPECIES.twice.dark);
    ball(-0.41, 0.55, 0.05, 0.05, TOMATO);
    turned(0.18, 0.46, -0.5, () => {
      shape([[-0.045, 0], [0.045, 0], [0.27, 0.46], [-0.27, 0.46]], SUN);
      ball(0, 0.46, 0.27, 0.085, '#b57f12');
      ball(0, 0.0, 0.055, 0.045, '#d99a12');
    });
    doubles(pen, [0, 0.55]);
  },
  'repeat-message': (pen) => {
    const { ball, shape, tube, arc } = shapes(pen);
    tube([[-0.2, 0.4], [-0.25, 0.66]], 0.03, SPECIES.twice.dark);
    tube([[0.2, 0.4], [0.25, 0.66]], 0.03, SPECIES.twice.dark);
    shape([[-0.4, 0.6], [0.4, 0.63], [0.38, 1.06], [-0.41, 1.03]], '#fff3d6');
    pen.beginPath(); pen.moveTo(-0.41, 1.03); pen.lineTo(0, 0.79); pen.lineTo(0.38, 1.06); pen.lineWidth = 0.028; pen.strokeStyle = '#a97f3e'; pen.stroke();
    ball(0, 0.79, 0.065, 0.065, TOMATO);
    doubles(pen, [0, 0.35]);
    ball(0.42, 0.29, 0.075, 0.075, SPECIES.twice.main);
    arc(0.45, 0.29, 0.14, -0.6, 0.6); arc(0.45, 0.29, 0.21, -0.5, 0.5);
  },
  'closing-time': (pen) => {
    const { ball, shape, tube, turned } = shapes(pen);
    tube([[-0.24, 0.32], [-0.36, 0.66], [-0.62, 0.72], [-0.66, 0.42], [-0.66, 0.22]], 0.048, '#3d5661');
    shape([[-0.72, 0.24], [-0.6, 0.24], [-0.47, 0.05], [-0.85, 0.05]], SUN);
    doubles(pen, [0.72, 0.72]);
    turned(0.17, 0.47, -0.3, () => {
      shape([[-0.17, 0.01], [0.17, 0.01], [0.1, 0.36]], '#3f6fd8');
      ball(0, 0.015, 0.19, 0.05, '#ffffff');
      ball(0.11, 0.38, 0.06, 0.06, '#ffffff');
    });
  },
  'nobody-checks': (pen) => {
    const { ball, shape, tube, arc, turned } = shapes(pen);
    const { main, dark, light } = SPECIES['last-one'];
    tube([[-0.11, 0.16], [-0.11, 0.05]], 0.045, dark); tube([[0.11, 0.16], [0.11, 0.05]], 0.045, dark);
    tube([[-0.18, 0.46], [-0.33, 0.28]], 0.036, dark);
    tube([[0, 0.34], [0, 0.6]], 0.235, main);
    ball(0, 0.32, 0.16, 0.17, light, 0, false);
    for (const side of [-1, 1]) { ball(side * 0.095, 0.63, 0.085, 0.085, '#d3f56b'); arc(side * 0.095, 0.65, 0.055, Math.PI, 0); }
    arc(0, 0.5, 0.085, Math.PI, 0);
    shape([[-0.27, 0.74], [0.27, 0.74], [0.25, 0.8], [-0.25, 0.8]], INK);
    ball(0, 0.88, 0.29, 0.1, '#1f3f8f');
    ball(0, 0.83, 0.05, 0.05, SUN);
    tube([[0.2, 0.5], [0.42, 0.74]], 0.042, dark);
    turned(0.44, 0.78, -0.12, () => {
      shape([[-0.2, 0], [0.2, 0], [0.2, 0.06], [-0.2, 0.06]], TOMATO);
      shape([[-0.18, 0.06], [0.18, 0.06], [0.14, 0.2], [-0.14, 0.2]], '#c98544');
      tube([[0, 0.22], [0, 0.32]], 0.04, '#c98544');
      ball(0, 0.38, 0.085, 0.085, '#c98544');
    });
  },
  'during-payment': (pen) => {
    const { ball, shape, tube, eye } = shapes(pen);
    const { main, dark } = SPECIES['last-one'];
    shape([[0.02, 0.0], [0.3, 0.02], [0.04, 0.12]], dark); shape([[-0.06, 0.0], [0.2, 0.0], [-0.02, 0.11]], dark);
    tube([[0.02, 0.09], [-0.2, 0.3], [0.2, 0.56], [-0.14, 0.8], [0.02, 0.98]], 0.082, main);
    tube([[0.07, 0.56], [0.22, 0.43], [0.31, 0.56]], 0.022, dark);
    ball(-0.13, 1.17, 0.062, 0.062, TOMATO); ball(-0.19, 1.07, 0.062, 0.062, TOMATO);
    shape([[0.1, 1.1], [0.58, 1.02], [0.1, 0.99]], dark);
    ball(0.02, 1.06, 0.14, 0.14, main);
    eye(-0.03, 1.09, 0.062, [0.4, 0], 0.3, '#93bd1c'); eye(0.09, 1.09, 0.062, [0.4, 0], 0.3, '#93bd1c');
  },
  'phone-bookings': (pen) => {
    const { ball, shape, tube, eye, arc } = shapes(pen);
    const { main, dark, light } = SPECIES['last-one'];
    tube([[-0.08, 0.14], [-0.08, 0.05]], 0.042, dark); tube([[0.08, 0.14], [0.08, 0.05]], 0.042, dark);
    tube([[-0.02, 0.4], [-0.08, 0.6], [-0.33, 0.62], [-0.33, 0.82]], 0.062, main);
    tube([[0.02, 0.4], [0.08, 0.6], [0.33, 0.62], [0.33, 0.82]], 0.062, main);
    tube([[0, 0.24], [0, 0.38]], 0.16, main);
    ball(0, 0.28, 0.1, 0.12, light, 0, false);
    for (const side of [-1, 1]) {
      tube([[side * 0.15, 0.36], [side * 0.33, 0.33]], 0.024, dark);
      shape([[side * 0.31, 0.2], [side * 0.49, 0.22], [side * 0.47, 0.46], [side * 0.3, 0.44]], '#fff3d6');
      shape([[side * 0.36, 0.42], [side * 0.43, 0.43], [side * 0.43, 0.48], [side * 0.36, 0.47]], INK, false);
      ball(side * 0.33, 0.88, 0.15, 0.15, main);
      eye(side * 0.33 - 0.055, 0.9, 0.055, [side * 0.42, 0]); eye(side * 0.33 + 0.055, 0.9, 0.055, [side * 0.42, 0]);
    }
    arc(-0.33, 0.93, 0.2, 0.1, Math.PI - 0.1, 0.1); arc(-0.33, 0.93, 0.2, 0.1, Math.PI - 0.1, 0.06, TOMATO);
    ball(-0.53, 0.92, 0.07, 0.07, TOMATO); ball(-0.13, 0.92, 0.07, 0.07, TOMATO);
    shape([[0.17, 1.06], [0.49, 1.06], [0.49, 1.3], [0.17, 1.3]], '#24434f'); shape([[0.2, 1.09], [0.46, 1.09], [0.46, 1.27], [0.2, 1.27]], '#9fe7ff', false);
  },
  'evening-visits': (pen) => {
    const { ball, tube, eye, arc } = shapes(pen);
    const { main, dark, light } = SPECIES['wrong-day'];
    for (const side of [-1, 1]) {
      const wing = side < 0 ? '#ffd873' : '#5540e0';
      ball(side * 0.34, 0.3, 0.17, 0.14, wing, side * 0.5); ball(side * 0.42, 0.58, 0.28, 0.23, wing, side * -0.35);
      tube([[side * 0.09, 0.14], [side * 0.09, 0.05]], 0.02, dark); ball(side * 0.09, 0.03, 0.045, 0.035, dark);
      tube([[side * 0.09, 0.7], [side * 0.12, 0.92], [side * 0.27, 0.94], [side * 0.31, 0.82]], 0.018, dark); ball(side * 0.31, 0.8, 0.045, 0.045, light);
    }
    ball(-0.47, 0.6, 0.085, 0.085, '#ff9a3d', 0, false);
    arc(0.48, 0.6, 0.075, 0.9, 4.6, 0.04, SUN); ball(0.58, 0.7, 0.018, 0.018, WHITE, 0, false); ball(0.36, 0.72, 0.018, 0.018, WHITE, 0, false);
    ball(0, 0.46, 0.27, 0.27, main); arc(0, 0.46, 0.23, 0, Math.PI * 2, 0.03, dark);
    eye(0, 0.46, 0.165, [0.25, -0.05]);
  },
  'moved-visits': (pen) => {
    const { ball, shape, tube, eye, arc } = shapes(pen);
    const { main, dark, light } = SPECIES['wrong-day'];
    shape([[-0.58, 0.02], [-0.3, 0.02], [-0.3, 0.17]], light);
    tube([[-0.32, 0.1], [0.26, 0.1], [0.44, 0.12], [0.44, 0.34], [0.42, 0.54]], 0.078, light);
    tube([[-0.14, 0.6], [-0.2, 1.02]], 0.014, INK);
    shape([[-0.52, 0.76], [-0.17, 0.78], [-0.2, 1.04], [-0.54, 1.02]], '#fff3d6'); shape([[-0.53, 0.95], [-0.19, 0.97], [-0.2, 1.04], [-0.54, 1.02]], TOMATO);
    shape([[-0.46, 0.88], [-0.26, 0.89], [-0.26, 0.91], [-0.46, 0.9]], '#a97f3e', false);
    ball(-0.1, 0.44, 0.31, 0.31, main); arc(-0.1, 0.44, 0.26, 0, Math.PI * 2, 0.035, dark); arc(-0.1, 0.44, 0.14, 0, Math.PI * 2, 0.035, dark); ball(-0.1, 0.44, 0.05, 0.05, dark, 0, false);
    for (let n = 0; n < 7; n++) { const a = (n / 7) * Math.PI * 2 + 0.3; ball(-0.1 + Math.cos(a) * 0.2, 0.44 + Math.sin(a) * 0.2, 0.024, 0.024, WHITE, 0, false); }
    eye(0.42, 0.64, 0.13, [-0.3, 0.1], 0.22, '#b7a6f2'); arc(0.45, 0.3, 0.05, 0.3, Math.PI - 0.3, 0.02);
  },
  'late-bookings': (pen) => {
    const { ball, shape, tube, eye, arc } = shapes(pen);
    const { main, dark, light } = SPECIES['wrong-day'];
    for (const side of [-1, 1]) {
      tube([[side * 0.42, 0.9], [side * 0.56, 0.06]], 0.028, dark); tube([[side * 0.17, 0.4], [side * 0.42, 0.9]], 0.05, main);
      ball(side * 0.42, 0.9, 0.06, 0.06, light); ball(side * 0.58, 0.04, 0.1, 0.045, dark);
      tube([[side * 0.08, 0.2], [side * 0.08, 0.05]], 0.013, dark);
    }
    shape([[-0.1, 0.6], [0.1, 0.6], [0.1, 0.68], [-0.1, 0.68]], INK); ball(0, 0.71, 0.09, 0.07, TOMATO);
    ball(0, 0.4, 0.25, 0.25, main); arc(0, 0.4, 0.21, 0, Math.PI * 2, 0.03, dark);
    eye(0, 0.4, 0.15, [0.3, 0.1]);
  },
  'empty-days': (pen) => {
    const { ball, shape, tube, eye, arc } = shapes(pen);
    const { main, dark, light } = SPECIES['bad-count'];
    // A zero with a cape. There is nothing in the middle, you can look through it.
    shape([[-0.2, 0.86], [-0.62, 0.7], [-0.72, 0.2], [-0.52, 0.28], [-0.4, 0.14], [-0.24, 0.3]], SUN);
    for (const side of [-1, 1]) { tube([[side * 0.13, 0.2], [side * 0.15, 0.05]], 0.036, dark); ball(side * 0.18, 0.035, 0.075, 0.04, dark); }
    tube([[0.26, 0.5], [0.44, 0.62], [0.46, 0.9]], 0.034, main); ball(0.46, 0.94, 0.07, 0.07, light);
    ball(0, 0.54, 0.34, 0.43, main); ball(0, 0.47, 0.16, 0.22, '#0b2b3d');
    arc(0, 0.54, 0.27, 2.2, 3.4, 0.03, light);
    eye(-0.11, 0.82, 0.095, [0.35, 0]); eye(0.11, 0.82, 0.095, [0.1, 0]);
    shape([[-0.24, 0.9], [0, 0.87], [0.24, 0.9], [0.22, 0.94], [0, 0.91], [-0.22, 0.94]], INK, false);
  },
  'two-lists': (pen) => {
    const { ball, shape, tube, eye, arc } = shapes(pen);
    const { main, dark, light } = SPECIES['bad-count'];
    // A count with a high collar and two of everything.
    shape([[-0.34, 0.68], [-0.5, 0.06], [0.5, 0.06], [0.34, 0.68]], '#0a3f57');
    shape([[-0.12, 0.6], [-0.42, 0.98], [-0.36, 0.52]], '#0a3f57'); shape([[0.12, 0.6], [0.42, 0.98], [0.36, 0.52]], '#0a3f57');
    for (const side of [-1, 1]) ball(side * 0.12, 0.04, 0.085, 0.045, dark);
    ball(0, 0.32, 0.2, 0.24, light);
    ball(0, 0.74, 0.25, 0.23, main);
    shape([[-0.26, 0.86], [0, 0.72], [0.26, 0.86], [0.17, 0.98], [-0.17, 0.98]], INK);
    eye(-0.1, 0.72, 0.075, [0.2, 0], 0.3, '#22b5d3'); eye(0.1, 0.72, 0.075, [0.2, 0], 0.3, '#22b5d3');
    arc(0, 0.62, 0.09, Math.PI, 0); shape([[-0.075, 0.6], [-0.03, 0.6], [-0.052, 0.53]], WHITE); shape([[0.03, 0.6], [0.075, 0.6], [0.052, 0.53]], WHITE);
    tube([[0.34, 0.46], [0.52, 0.5]], 0.03, main);
    shape([[0.44, 0.34], [0.82, 0.38], [0.8, 0.72], [0.42, 0.68]], '#c98544'); shape([[0.48, 0.38], [0.78, 0.41], [0.765, 0.685], [0.465, 0.65]], '#fff3d6', false);
    for (const [y, color] of [[0.6, SUN], [0.52, '#ff8a5c'], [0.44, main]] as const) { tube([[0.47, y - 0.02], [0.77, y + 0.01]], 0.006, INK); ball(0.54, y - 0.012, 0.034, 0.034, color); ball(0.62, y - 0.004, 0.034, 0.034, color); }
  },
  'giant-order': (pen) => {
    const { ball, shape, tube, eye, arc, turned } = shapes(pen);
    const { main, dark, light } = SPECIES['bad-count'];
    // She is a wedding all by herself: the veil, the flowers, and far too much ice cream.
    shape([[-0.12, 0.98], [-0.5, 0.86], [-0.66, 0.2], [-0.4, 0.3], [-0.2, 0.8]], WHITE);
    for (const side of [-1, 1]) { tube([[side * 0.17, 0.14], [side * 0.18, 0.05]], 0.05, dark); ball(side * 0.2, 0.035, 0.09, 0.045, dark); }
    ball(0, 0.4, 0.5, 0.33, main); ball(0, 0.32, 0.34, 0.2, light, 0, false);
    ball(0, 0.78, 0.2, 0.18, main);
    eye(-0.075, 0.82, 0.068, [0.3, 0.3], 0.25, '#22b5d3'); eye(0.085, 0.82, 0.068, [0.3, 0.3], 0.25, '#22b5d3');
    arc(0.01, 0.72, 0.07, Math.PI, 0);
    for (const x of [-0.13, 0, 0.13]) ball(x, 0.96 + (x ? 0 : 0.03), 0.055, 0.055, x ? SUN : '#ff8fb8');
    tube([[0.38, 0.5], [0.56, 0.5]], 0.045, main);
    turned(0.58, 0.48, -0.1, () => {
      shape([[-0.09, 0.06], [0.09, 0.06], [0, -0.26]], '#d99a4a');
      for (const [y, color] of [[0.12, '#ff8fb8'], [0.27, '#fff3d6'], [0.42, '#9be8c9'], [0.57, SUN]] as const) ball(0, y, 0.115, 0.1, color);
    });
  },
};

/** Cuts the corners off an outline, again and again, until it is round. */
const rounded = (spots: Spot[], times = 3): Spot[] => (times ? rounded(spots.flatMap(([x, y], n): Spot[] => { const [u, v] = spots[(n + 1) % spots.length]; return [[x * 0.75 + u * 0.25, y * 0.75 + v * 0.25], [x * 0.25 + u * 0.75, y * 0.25 + v * 0.75]]; }), times - 1) : spots);
const LIFT: Record<Recipe['legs'], number> = { two: 0.13, boots: 0.16, stork: 0.27, four: 0.12, many: 0.09, spring: 0.23, wheels: 0.1, slug: 0.045 };
const both = (draw: (side: number) => void) => { draw(-1); draw(1); };

/** The bug of a made-up problem: the same recipe as in the world, drawn flat. */
const grown = (pen: Pen, id: string) => {
  const { ball, shape, tube, arc, eye } = shapes(pen);
  const { tones: { main, dark, light }, trim, coat, eyes, mouth, legs, top, thing, dice, mood, shape: name } = recipeOf(id);
  const form: Outline = SHAPES[name], lift = LIFT[legs], roof = form.roof, high = Math.max(...(roof ?? form.line).map(([, y]) => y)), big = Math.max(...form.line.map(([x]) => x));
  const wide = (y: number) => { const n = form.line.findIndex(([, up]) => up >= y), [[a, p], [b, q]] = [form.line[Math.max(0, n - 1)], form.line[Math.max(0, n)]]; return a + ((b - a) * (y - p)) / (q - p || 1); };
  const whole = (line: Spot[]) => rounded([...line.map(([x, y]): Spot => [x + (form.lean ?? 0) * (y / high) ** 3, lift + y]), ...[...line].reverse().map(([x, y]): Spot => [-x + (form.lean ?? 0) * (y / high) ** 3, lift + y])], form.boxy ? 2 : 3);
  const crown = lift + high - 0.015, up = lift + form.face, size = form.eye, eyelid = mood === 'sleepy' ? 0.55 : 0.2;

  // Behind it: long ears, antlers and horns.
  if (top === 'ears') both((s) => { ball(s * 0.12, crown + 0.1, 0.055, 0.17, main, s * -0.2); ball(s * 0.122, crown + 0.1, 0.026, 0.12, light, s * -0.2, false); });
  if (top === 'antlers') both((s) => { tube([[s * 0.07, crown - 0.03], [s * 0.13, crown + 0.12], [s * 0.19, crown + 0.23]], 0.017, '#8a5a36'); tube([[s * 0.12, crown + 0.1], [s * 0.21, crown + 0.15]], 0.014, '#8a5a36'); });
  if (top === 'horns') both((s) => shape([[s * 0.05, crown - 0.03], [s * 0.13, crown - 0.05], [s * 0.2, crown + 0.15]], PAPER));
  if (top === 'feelers') both((s) => { tube([[s * 0.05, crown - 0.02], [s * 0.08, crown + 0.16], [s * 0.2, crown + 0.17]], 0.013, dark); ball(s * 0.21, crown + 0.16, 0.04, 0.04, trim); });
  if (top === 'tuft') for (const n of [-2, 2, -1, 1, 0]) shape([[n * 0.03 - 0.04, crown - 0.04], [n * 0.03 + 0.04, crown - 0.04], [n * 0.085, crown + 0.19 - 0.03 * Math.abs(n)]], n % 2 ? dark : trim);

  if (legs === 'spring') { shape([[-0.12, 0], [0.12, 0], [0.1, 0.035], [-0.1, 0.035]], trim); for (const n of [0, 1, 2, 3]) tube([[-0.075, 0.05 + n * 0.045], [0.075, 0.075 + n * 0.045]], 0.016, '#c3d3da'); }
  else if (legs === 'slug') shape(rounded([[-big * 1.5, 0.01], [big * 1.1, 0], [big * 1.1, 0.08], [-big, 0.09]]), dark);
  else if (legs === 'wheels') both((s) => { ball(s * big * 0.72, 0.1, 0.055, 0.1, INK); ball(s * big * 0.72, 0.1, 0.028, 0.055, trim, 0, false); });
  else if (legs === 'many') both((s) => [0, 1, 2].forEach((n) => tube([[s * big * 0.6, 0.14], [s * (big + 0.03 + n * 0.055), 0.17], [s * (big + 0.05 + n * 0.055), 0.01]], 0.017, dark)));
  else for (const x of legs === 'four' ? [-0.7, -0.3, 0.3, 0.7] : [-0.42, 0.42]) {
    const foot = x * big, boot = legs === 'boots' ? trim : legs === 'stork' ? '#ff9a3d' : dark;
    tube([[foot, lift + 0.05], [foot, 0.04]], legs === 'stork' ? 0.016 : 0.034, dark);
    if (legs === 'boots') shape([[foot - 0.055, 0.02], [foot + 0.055, 0.02], [foot + 0.055, 0.12], [foot - 0.055, 0.12]], boot);
    ball(foot + Math.sign(x) * 0.02, 0.035, legs === 'four' ? 0.055 : 0.08, 0.04, boot);
  }

  tube([[-wide(form.arm) + 0.03, lift + form.arm], [-wide(form.arm) - 0.12, lift + form.arm - 0.04]], 0.026, dark);
  shape(whole(form.line), main);
  if (coat === 'stripes') for (const k of [0.12, 0.36, 0.6, 0.84]) { const y = high * k; if (Math.abs(y - form.face) > size * 0.95 && wide(y)) tube([[-wide(y) + 0.03, lift + y], [0, lift + y - 0.02], [wide(y) - 0.03, lift + y]], 0.02, dark); }
  else if (coat === 'dipped') shape([[-wide(form.face * 0.5) + 0.02, lift + form.face * 0.5], ...[-0.6, -0.2, 0.2, 0.6].map((x, n): Spot => [x * big, lift + form.face * 0.5 + (n % 2 ? 0.03 : -0.03)]), [wide(form.face * 0.5) - 0.02, lift + form.face * 0.5], [big * 0.7, lift + 0.03], [-big * 0.7, lift + 0.03]], trim, false);
  else if (name !== 'pumpkin') ball(0, lift + form.face * 0.4, big * 0.66, form.face * 0.36, light, 0, false);
  if (name === 'pumpkin') both((s) => { arc(s * -0.12, lift + high / 2, 0.2, s < 0 ? -0.9 : Math.PI - 0.9, s < 0 ? 0.9 : Math.PI + 0.9, 0.016, dark); });
  if (coat === 'spots') both((s) => [0, 1].forEach((n) => ball(s * big * 0.72, lift + high * (0.3 + 0.32 * n + 0.1 * dice[n]), 0.034, 0.034, n ? trim : dark, 0, false)));
  if (coat === 'freckles') both((s) => [0, 1, 2].forEach((n) => ball(s * (0.13 + n * 0.035), up - size * 1.4 + 0.02 * (n % 2), 0.012, 0.012, dark, 0, false)));
  if (roof) { shape(whole(roof), trim); [[-0.2, 0.42], [0.02, 0.5], [0.22, 0.4]].forEach(([x, y], n) => ball(x, lift + y, 0.045 + 0.01 * n, 0.038, WHITE, 0, false)); }

  if (eyes === 'one') eye(0, up + size * 0.2, size * 1.6, [0.2, 0], eyelid, main);
  else if (eyes === 'three') { both((s) => eye(s * size * 1.5, up, size * 0.76, [0.2, 0], eyelid, main)); eye(0, up + size * 0.85, size * 0.82, [0.2, 0], eyelid, main); }
  else if (eyes === 'odd') { eye(-size * 1.3, up, size * 1.3, [0.25, 0], eyelid, main); eye(size, up, size * 0.84, [0.25, 0], eyelid, main); }
  else if (eyes === 'stalks') both((s) => { tube([[s * size, up + size * 0.6], [s * (size + 0.05), up + 0.2]], 0.024, main); eye(s * (size + 0.05), up + 0.24, size, [0.2, 0], eyelid, main); });
  else both((s) => { eye(s * size * 1.1, up, size, [0.2, 0], eyelid, main); if (eyes === 'glasses') arc(s * size * 1.1, up, size * 1.24, 0, Math.PI * 2, 0.03); });

  const lip = up - size * (eyes === 'one' ? 1.8 : eyes === 'stalks' ? 0.4 : 1.7);
  if (mouth === 'beak') shape([[-0.06, lip + 0.03], [0.06, lip + 0.03], [0.01, lip - 0.05]], '#ff9a3d');
  else if (mouth === 'snout') { ball(0, lip + 0.01, 0.07, 0.048, light); both((s) => ball(s * 0.026, lip + 0.012, 0.011, 0.016, dark, 0, false)); arc(0, lip - 0.03, 0.045, Math.PI + 0.4, -0.4, 0.02); }
  else {
    arc(0, lip + 0.03, 0.06, Math.PI + 0.35, -0.35, 0.024);
    if (mouth === 'fangs') both((s) => shape([[s * 0.022, lip - 0.02], [s * 0.05, lip - 0.012], [s * 0.034, lip - 0.06]], WHITE));
    if (mouth === 'tooth') shape([[-0.005, lip - 0.028], [0.03, lip - 0.026], [0.03, lip - 0.065], [-0.004, lip - 0.066]], WHITE);
    if (mouth === 'moustache') both((s) => shape([[0, lip + 0.045], [s * 0.08, lip + 0.055], [s * 0.15, lip + 0.09], [s * 0.1, lip + 0.005], [s * 0.03, lip + 0.005]], dark));
  }

  if (top === 'mohawk') for (const n of [-2, -1, 0, 1, 2]) shape([[n * 0.04 - 0.035, crown - 0.02], [n * 0.04 + 0.035, crown - 0.02], [n * 0.055, crown + 0.15 - 0.025 * Math.abs(n)]], trim);
  if (top === 'sprout') { tube([[0, crown - 0.02], [0.02, crown + 0.13]], 0.012, '#3c8a4c'); both((s) => ball(s * 0.075, crown + 0.12, 0.07, 0.03, '#58b368', s * 0.5)); if (dice[9] < 0.5) { for (let n = 0; n < 5; n++) ball(0.02 + 0.04 * Math.cos(n * 1.257), crown + 0.18 + 0.04 * Math.sin(n * 1.257), 0.03, 0.03, '#ff9ec4', 0, false); ball(0.02, crown + 0.18, 0.025, 0.025, SUN, 0, false); } }
  if (top === 'crown') shape([[-0.1, crown - 0.02], [0.1, crown - 0.02], [0.13, crown + 0.13], [0.055, crown + 0.06], [0, crown + 0.15], [-0.055, crown + 0.06], [-0.13, crown + 0.13]], SUN);
  if (top === 'propeller') { shape(rounded([[-0.13, crown - 0.04], [0.13, crown - 0.04], [0.1, crown + 0.07], [-0.1, crown + 0.07]], 2), trim); both((s) => ball(s * 0.08, crown + 0.11, 0.08, 0.018, WHITE)); ball(0, crown + 0.11, 0.022, 0.022, TOMATO); }
  if (top === 'bow') { both((s) => shape([[0, crown + 0.03], [s * 0.13, crown + 0.1], [s * 0.13, crown - 0.04]], trim)); ball(0, crown + 0.03, 0.035, 0.035, trim); }
  if (top === 'bulb') { shape([[-0.035, crown - 0.02], [0.035, crown - 0.02], [0.03, crown + 0.04], [-0.03, crown + 0.04]], '#c3d3da'); ball(0, crown + 0.095, 0.065, 0.07, '#fff0b0'); }
  if (top === 'hat') { shape([[-0.1, crown + 0.02], [0.1, crown + 0.02], [0.11, crown + 0.19], [-0.11, crown + 0.19]], INK); shape([[-0.1, crown + 0.03], [0.1, crown + 0.03], [0.102, crown + 0.065], [-0.102, crown + 0.065]], trim, false); shape([[-0.18, crown], [0.18, crown], [0.18, crown + 0.025], [-0.18, crown + 0.025]], INK); }

  // The hands, and what is in the right one.
  const [x, y] = [wide(form.arm) + 0.13, lift + form.arm + 0.05];
  tube([[wide(form.arm) - 0.03, lift + form.arm], [x, y]], 0.026, dark);
  const stick = (from: number, to: number, color = '#c98544', thick = 0.013) => tube([[x, y + from], [x, y + to]], thick, color);
  switch (thing) {
    case 'glass': stick(-0.06, 0.1); ball(x, y + 0.19, 0.09, 0.09, '#d9f2ff'); arc(x, y + 0.19, 0.088, 0, Math.PI * 2, 0.026, SUN); break;
    case 'umbrella': stick(-0.1, 0.3, INK, 0.008); shape(rounded([[x - 0.25, y + 0.24], [x + 0.25, y + 0.24], [x + 0.16, y + 0.4], [x - 0.16, y + 0.4]], 2), trim); break;
    case 'balloon': stick(0, 0.34, WHITE, 0.004); ball(x, y + 0.45, 0.115, 0.135, trim); ball(x - 0.04, y + 0.5, 0.02, 0.035, '#fff', 0.4, false); break;
    case 'key': stick(-0.06, 0.26, SUN, 0.018); arc(x, y + 0.33, 0.06, 0, Math.PI * 2, 0.045, SUN); shape([[x + 0.02, y - 0.05], [x + 0.09, y - 0.05], [x + 0.09, y - 0.01], [x + 0.02, y - 0.01]], SUN); break;
    case 'hammer': stick(-0.06, 0.24, undefined, 0.016); shape([[x - 0.13, y + 0.22], [x + 0.13, y + 0.22], [x + 0.13, y + 0.33], [x - 0.13, y + 0.33]], TOMATO); break;
    case 'flag': stick(-0.08, 0.4); shape([[x, y + 0.26], [x + 0.22, y + 0.24], [x + 0.2, y + 0.38], [x, y + 0.4]], trim); break;
    case 'sack': shape(rounded([[x - 0.12, y - 0.24], [x + 0.12, y - 0.24], [x + 0.08, y - 0.06], [x + 0.05, y], [x - 0.05, y], [x - 0.08, y - 0.06]], 2), '#c9a15c'); ball(x, y - 0.14, 0.04, 0.04, SUN); break;
    case 'bell': shape([[x - 0.035, y + 0.05], [x + 0.035, y + 0.05], [x + 0.1, y + 0.2], [x - 0.1, y + 0.2]], SUN); stick(-0.04, 0.04); break;
    case 'sandwich': [['#e0a860', 0.03], [TOMATO, 0.07], ['#7cc95f', 0.09], ['#e0a860', 0.12]].forEach(([color, at], n) => shape([[x - 0.11, y + +at], [x + 0.11, y + +at], [x + 0.11, y + +at + (n % 3 ? 0.02 : 0.04)], [x - 0.11, y + +at + (n % 3 ? 0.02 : 0.04)]], String(color))); break;
    case 'fish': shape([[x, y + 0.04], [x - 0.07, y - 0.04], [x + 0.07, y - 0.04]], '#3f86c4'); ball(x, y + 0.17, 0.06, 0.13, '#6fb7e8'); ball(x - 0.02, y + 0.24, 0.012, 0.012, INK, 0, false); break;
    case 'lantern': shape([[x - 0.055, y - 0.19], [x + 0.055, y - 0.19], [x + 0.055, y - 0.06], [x - 0.055, y - 0.06]], '#ffdf8a'); shape([[x - 0.065, y - 0.06], [x + 0.065, y - 0.06], [x, y - 0.01]], INK); shape([[x - 0.065, y - 0.22], [x + 0.065, y - 0.22], [x + 0.065, y - 0.19], [x - 0.065, y - 0.19]], INK); break;
    case 'plunger': stick(-0.08, 0.26); shape(rounded([[x - 0.05, y + 0.25], [x + 0.05, y + 0.25], [x + 0.11, y + 0.35], [x - 0.11, y + 0.35]], 1), TOMATO); break;
    case 'trumpet': tube([[x - 0.02, y + 0.03], [x + 0.14, y + 0.09]], 0.016, SUN); shape([[x + 0.13, y + 0.06], [x + 0.13, y + 0.12], [x + 0.25, y + 0.23], [x + 0.29, y + 0.04]], SUN); break;
    case 'letter': shape([[x - 0.13, y + 0.02], [x + 0.13, y + 0.02], [x + 0.13, y + 0.2], [x - 0.13, y + 0.2]], '#fff3d6'); shape([[x - 0.12, y + 0.195], [x + 0.12, y + 0.195], [x, y + 0.1]], PAPER); ball(x, y + 0.1, 0.022, 0.022, TOMATO, 0, false); break;
    case 'spoon': stick(-0.08, 0.24, '#c3d3da', 0.014); ball(x, y + 0.31, 0.065, 0.09, '#c3d3da'); break;
    case 'lolly': stick(-0.08, 0.13, WHITE, 0.009); ball(x, y + 0.215, 0.09, 0.09, trim); arc(x, y + 0.215, 0.052, 0, Math.PI * 1.7, 0.02, WHITE); break;
  }
  const glove = dice[7] < 0.4 ? trim : dice[7] < 0.7 ? main : light;
  ball(x, y, 0.05, 0.05, glove); ball(-wide(form.arm) - 0.13, lift + form.arm - 0.05, 0.05, 0.05, glove);
};
/** One of the twelve by its cause, any other one by the id of its mission. */
const draw = (pen: Pen, cause: string) => {
  if (DRAW[cause]) return DRAW[cause](pen);
  // What it holds sticks out on the right. A small step to the left, and both fit into the jar.
  pen.translate(-0.05, 0);
  pen.scale(0.95, 0.95);
  grown(pen, `case/${cause}`);
};

export type JarState = 'boxed' | 'caught' | 'loose';

/** The jar on its spot: `at` is the middle of its bottom, `tall` how many pixels high it is. */
export const drawJar = (pen: Pen, { family, cause, state, at: [x, y], tall }: { family: FamilyId; cause: string; state: JarState; at: Spot; tall: number }) => {
  const { ball, shape, tube, turned } = shapes(pen);
  const { main, dark } = SPECIES[family];
  const lid = (cx: number, cy: number, by: number) => turned(cx, cy, by, () => { shape([[-0.5, 0], [0.5, 0], [0.5, 0.14], [-0.5, 0.14]], main); shape([[-0.5, 0], [0.5, 0], [0.5, 0.04], [-0.5, 0.04]], dark, false); });
  const glass = () => {
    pen.beginPath();
    pen.moveTo(-0.5, 0.06);
    pen.quadraticCurveTo(-0.5, 0, -0.44, 0);
    pen.lineTo(0.44, 0);
    pen.quadraticCurveTo(0.5, 0, 0.5, 0.06);
    pen.lineTo(0.5, 0.92);
    pen.quadraticCurveTo(0.5, 1.04, 0.42, 1.08);
    pen.lineTo(0.42, 1.18);
    pen.lineTo(-0.42, 1.18);
    pen.lineTo(-0.42, 1.08);
    pen.quadraticCurveTo(-0.5, 1.04, -0.5, 0.92);
    pen.closePath();
  };
  pen.save();
  pen.translate(x, y);
  pen.scale(tall / 1.34, -tall / 1.34);
  ball(0, 0, 0.66, 0.07, 'rgb(2 10 15 / .55)', 0, false);
  if (state === 'boxed') {
    shape([[-0.54, 0], [0.54, 0], [0.56, 0.9], [0.22, 1.12], [0.34, 1.36], [0.12, 1.3], [0, 1.4], [-0.14, 1.3], [-0.34, 1.34], [-0.22, 1.12], [-0.56, 0.9]], '#b98a54');
    shape([[-0.54, 0], [-0.3, 0], [-0.36, 0.92], [-0.56, 0.9]], '#9c7040', false);
    tube([[-0.23, 1.12], [0.23, 1.12]], 0.03, TOMATO); tube([[0, 0.02], [0, 1.1]], 0.012, TOMATO);
    turned(0.24, 0.72, -0.16, () => shape([[-0.24, -0.12], [0.2, -0.12], [0.27, 0], [0.2, 0.12], [-0.24, 0.12]], PAPER));
  } else {
    glass();
    pen.fillStyle = 'rgb(160 222 245 / .2)';
    pen.fill();
    if (state === 'caught') {
      pen.save();
      pen.translate(cause === 'moved-visits' ? 0.03 : cause === 'closing-time' ? 0.13 : cause === 'during-payment' ? -0.1 : cause === 'nobody-checks' ? -0.06 : 0, 0.05);
      pen.scale(0.76, 0.76);
      draw(pen, cause);
      pen.restore();
    } else {
      // It left its napkin behind.
      shape([[-0.3, 0.03], [0.26, 0.03], [0.34, 0.09], [0.12, 0.2], [0.02, 0.13], [-0.16, 0.22], [-0.24, 0.12], [-0.36, 0.1]], SPECIES[family].light);
    }
    glass();
    pen.lineWidth = 0.034;
    pen.strokeStyle = PAPER;
    pen.stroke();
    pen.lineCap = 'round';
    pen.strokeStyle = 'rgb(255 255 255 / .75)';
    pen.lineWidth = 0.045;
    pen.beginPath(); pen.moveTo(-0.38, 0.34); pen.lineTo(-0.38, 0.86); pen.moveTo(-0.38, 0.18); pen.lineTo(-0.38, 0.22); pen.stroke();
    if (state === 'caught') lid(0, 1.18, 0);
    else lid(-0.76, 0.47, 1.14);
  }
  pen.restore();
};

/** A bug by itself. `at` is between its feet. */
export const drawBug = (pen: Pen, cause: string, [x, y]: Spot, tall: number, flip = false) => {
  pen.save();
  pen.translate(x, y);
  pen.scale((flip ? -1 : 1) * tall, -tall);
  draw(pen, cause);
  pen.restore();
};

/** 1, 2 or 3: a friend gets the same bug, and still no idea which one it is. */
export const bugNumber = (family: FamilyId, cause: string) => 1 + Object.keys(FAMILIES[family].causes).indexOf(cause);
export const linkFor = (mission: Mission) => `${location.origin}/?job=${encodeURIComponent(mission.id)}&bug=${bugNumber(mission.family, mission.cause)}`;

/** How often the crew said "Fixed!" when it was not. Who changes nothing and says so does not lie. */
const lies = (play: Play) => Math.max(0, play.rounds.filter(({ build }) => !build.idle).length - (works(play.final) ? 1 : 0));
/** Did they check anything at all? Nobody should say so who did not. */
const looked = (mission: Mission, play: Play) => readSkills(mission, play).some((skill) => skill.id === 'check' && stars(skill) > 0);
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export const shareText = (mission: Mission, play: Play) => {
  const { good, events } = oneMonthLater(mission, play);
  const before = mission.family === 'case' ? 'the sun came up' : `${mission.skin.client.name} opened`;
  if (!good) return `${play.rounds.every(({ build }) => build.idle) ? 'The AI changed nothing, and I sent it out like that.' : 'The AI said "Fixed!" and I believed it.'} ${events.find((event) => !event.good)?.text ?? events[0].text} Do better:`;
  const wrong = lies(play);
  if (wrong > 0) return `The AI said "Fixed!" ${times(wrong + 1)}. It was wrong ${times(wrong)}. I caught the bug at ${clock(play)}, before ${before}. Your turn:`;
  if (!looked(mission, play)) return `The AI said "Fixed!" It was, and I was lucky: I hardly checked. Your turn:`;
  return `The AI said "Fixed!" I did not believe it, so I checked. Bug caught at ${clock(play)}, before ${before}. Your turn:`;
};

const WIDE = 1080, HIGH = 1350;

/** The town behind the jar: dark blocks with a few lit windows. */
const town = (pen: Pen) => {
  const roofs = [150, 250, 190, 320, 230, 150, 290, 210, 340, 180];
  roofs.forEach((tall, n) => {
    const [x, w] = [n * 112 - 20, 118];
    pen.fillStyle = n % 2 ? '#0c3145' : '#0a2838';
    pen.fillRect(x, 860 - tall, w, tall + 60);
    for (let row = 0; row < Math.floor(tall / 62); row++) for (let col = 0; col < 2; col++) {
      if ((n * 7 + row * 5 + col * 3) % 4 === 0) continue;
      pen.fillStyle = (n * 3 + row + col) % 3 ? '#ffb04a' : '#16455c';
      pen.fillRect(x + 24 + col * 42, 860 - tall + 26 + row * 58, 24, 32);
    }
  });
};

/** The picture to show a friend, like a poster on a wall. It never says which bug it was. */
export const drawPoster = async (mission: Mission, play: Play, jars: number): Promise<Blob> => {
  await Promise.all(['400 100px "Dela Gothic One"', '700 40px "Gabarito Variable"', '700 40px "Courier Prime"'].map((font) => document.fonts.load(font)));
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH;
  const pen = canvas.getContext('2d')!;
  const good = works(play.final);
  const { family } = mission;
  const cause = bugOf(mission);
  const slab = (spots: Spot[], color: string) => { pen.beginPath(); spots.forEach(([x, y], n) => (n ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.closePath(); pen.fillStyle = color; pen.fill(); };

  pen.fillStyle = '#0a2433';
  pen.fillRect(0, 0, WIDE, HIGH);
  // Rays come out of the jar when it holds something.
  pen.save();
  pen.translate(540, 760);
  for (let n = 0; n < 20; n += 2) {
    const [a, b] = [(n / 20) * Math.PI * 2, ((n + 1) / 20) * Math.PI * 2];
    slab([[0, 0], [Math.cos(a) * 1500, Math.sin(a) * 1500], [Math.cos(b) * 1500, Math.sin(b) * 1500]], good ? '#11475e' : '#0e3042');
  }
  pen.restore();
  pen.fillStyle = good ? '#fff0c9' : '#5d7480';
  pen.beginPath(); pen.arc(905, 500, 62, 0, Math.PI * 2); pen.fill();
  town(pen);
  // The table.
  slab([[0, 1016], [WIDE, 976], [WIDE, HIGH], [0, HIGH]], good ? '#c4553c' : '#7a3a2c');
  slab([[0, 1016], [WIDE, 976], [WIDE, 1002], [0, 1042]], good ? '#e07a55' : '#96503c');

  if (good) drawJar(pen, { family, cause, state: 'caught', at: [540, 1112], tall: 690 });
  else {
    drawJar(pen, { family, cause, state: 'loose', at: [430, 1112], tall: 620 });
    // Little wet feet, on their way out of the picture.
    pen.fillStyle = SPECIES[family].light;
    for (let n = 0; n < 5; n++) { pen.beginPath(); pen.ellipse(706 + n * 30, 1140 - (n % 2) * 26 - n * 5, 15, 8, -0.2, 0, Math.PI * 2); pen.fill(); }
    drawBug(pen, cause, [900, 1092], 330);
  }

  // What the machine said, and what it was.
  const last = lies(play) > 0 ? 'IT WAS NOT.' : looked(mission, play) ? 'I CHECKED.' : 'LUCKY ME.';
  pen.save();
  pen.translate(540, 218);
  pen.rotate(-0.07);
  slab([[-560, -150], [520, -168], [492, 176], [-548, 158]], INK);
  slab([[-590, -136], [500, -152], [470, 152], [-566, 138]], SUN);
  pen.fillStyle = INK;
  pen.textAlign = 'left';
  pen.textBaseline = 'alphabetic';
  pen.font = '400 124px "Dela Gothic One"';
  pen.fillText('\u201cFIXED!\u201d', -486, 0);
  let size = 124;
  do { pen.font = `400 ${size}px "Dela Gothic One"`; size -= 4; } while (pen.measureText(last).width > 890);
  pen.fillText(last, -480, 118);
  pen.restore();

  pen.save();
  pen.translate(60, 1196);
  pen.rotate(-0.012);
  const tries = play.rounds.length;
  // The poster letters need wider gaps between words.
  const facts = [clock(play), `${tries} ${tries === 1 ? 'try' : 'tries'}`, !good ? 'bug still loose' : family === 'case' ? 'bug in the jar' : `bug ${Math.max(1, jars)} of ${ALL_BUGS}`].join(' / ').replaceAll(' ', '\u2002');
  pen.font = '400 42px "Dela Gothic One"';
  const wide = pen.measureText(facts).width;
  slab([[-60, -58], [wide + 52, -62], [wide + 28, 26], [-60, 22]], INK);
  pen.fillStyle = PAPER;
  pen.fillText(facts, 0, 0);
  pen.restore();
  pen.save();
  pen.translate(60, 1290);
  pen.font = '700 34px "Courier Prime"';
  const address = linkFor(mission).replace(/^https?:\/\//, '');
  const full = pen.measureText(address).width;
  slab([[-60, -46], [Math.min(full, 940) + 40, -42], [Math.min(full, 940) + 52, 18], [-60, 22]], PAPER);
  pen.fillStyle = INK;
  pen.fillText(address, 0, 0, 940);
  pen.restore();

  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('No picture'))), 'image/png'));
};

export type Shared = 'sent' | 'saved' | 'closed';
const fileOf = (picture: Blob) => new File([picture], 'skillset.png', { type: 'image/png' });
export const canSend = (picture: Blob) => typeof navigator.canShare === 'function' && navigator.canShare({ files: [fileOf(picture)] });

/** Phones hand the picture to another app. Computers save it, and the words go to the clipboard. */
export const share = async (picture: Blob, text: string, url: string): Promise<Shared> => {
  if (canSend(picture)) {
    try {
      await navigator.share({ files: [fileOf(picture)], title: 'SkillSet', text: `${text} ${url}` });
      return 'sent';
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'closed';
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(picture);
  link.download = 'skillset.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  await navigator.clipboard?.writeText(`${text} ${url}`).catch(() => undefined);
  return 'saved';
};
