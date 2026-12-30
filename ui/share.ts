'use client';

import { FAMILIES } from '@/game/mission';
import { clock, works, type Play } from '@/game/play';
import { oneMonthLater } from '@/game/score';
import type { FamilyId, Mission } from '@/game/types';

import { seedOf } from './bugs';
import { bugOf } from './play/kit';

/** What a bug is called. Nobody may read this before the power cut is over. */
export const BUG_NAMES: Record<string, string> = {
  'lost-answer': 'Hello-Hello', 'repeat-message': 'Knock-Knock', 'closing-time': 'Gimme-Gimme',
  'nobody-checks': 'Captain Yes', 'during-payment': 'Lady Squeeze-In', 'phone-bookings': 'Mister Two-Lists',
  'evening-visits': 'Half-Past Tomorrow', 'moved-visits': "Yesterday's News", 'late-bookings': 'One Hop Too Far',
  'empty-days': 'Zero Hero', 'two-lists': 'Count Double', 'giant-order': 'Heavy Betty',
};

/** How many bugs there are to catch. */
export const ALL_BUGS = Object.keys(BUG_NAMES).length;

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

/** A bug from a made-up problem grows out of its own name: always the same one, and hardly ever the same as another. */
const grown = (id: string) => (pen: Pen) => {
  const { ball, shape, tube, arc, eye, turned } = shapes(pen);
  const { main, dark, light } = SPECIES.case;
  const one = <T,>(what: string, list: readonly T[]) => list[seedOf(`${what} ${id}`) % list.length];
  const body = one('body', ['ball', 'pear', 'box', 'worm'] as const);
  const [top, wide] = { ball: [0.72, 0.3], pear: [0.86, 0.2], box: [0.74, 0.27], worm: [0.8, 0.17] }[body];
  for (const x of one('legs', [[-0.14, 0.14], [-0.2, -0.07, 0.07, 0.2], [-0.24, 0, 0.24]] as const)) { tube([[x * 0.8, 0.2], [x, 0.05]], 0.032, dark); ball(x * 1.1, 0.035, 0.06, 0.035, dark); }
  const arms = one('arms', [[0.5, 0.72], [0.42, 0.24], [0.56, 0.5]] as const);
  for (const side of [-1, 1]) { tube([[side * wide * 0.8, 0.42], [side * (wide + 0.1), 0.38], [side * arms[0], arms[1]]], 0.03, dark); ball(side * arms[0], arms[1], 0.055, 0.055, light); }
  if (body === 'ball') ball(0, 0.42, 0.3, 0.3, main);
  if (body === 'pear') { ball(0, 0.34, 0.29, 0.25, main); ball(0, 0.68, 0.2, 0.19, main); ball(0, 0.5, 0.17, 0.14, main, 0, false); }
  if (body === 'box') shape([[-0.27, 0.13], [0.25, 0.1], [0.3, 0.71], [-0.24, 0.74]], main);
  if (body === 'worm') tube([[-0.36, 0.14], [0.2, 0.12], [0.12, 0.4], [-0.08, 0.5], [0, 0.72]], 0.13, main);
  if (one('coat', [true, false])) for (const [x, y] of [[-0.12, 0.24], [0.1, 0.2], [0.14, 0.34], [-0.05, 0.33]] as const) ball(x, y, 0.035, 0.035, dark, 0, false);
  else ball(0, 0.27, 0.13, 0.1, light, 0, false);
  const high = body === 'ball' ? 0.5 : top - 0.18, lid = one('lids', [0, 0.25, 0.5]);
  const eyes = one('eyes', [[[0, 0.13]], [[-0.095, 0.085], [0.095, 0.085]], [[-0.13, 0.065], [0, 0.085], [0.13, 0.065]]] as const);
  for (const [x, r] of eyes) eye(x, high, r, [0.25, 0.05], lid, '#d9772a');
  arc(0, high - 0.13, 0.07, one('mouth', [Math.PI + 0.3, 0.2]), one('mouth', [Math.PI * 2 - 0.3, Math.PI - 0.2]));
  const hat = one('hat', ['feelers', 'party', 'leaf', 'crown', 'pot'] as const);
  if (hat === 'feelers') for (const side of [-1, 1]) { tube([[side * 0.07, top - 0.02], [side * 0.1, top + 0.14], [side * 0.22, top + 0.2]], 0.014, dark); ball(side * 0.23, top + 0.21, 0.045, 0.045, TOMATO); }
  if (hat === 'party') turned(0.04, top - 0.04, -0.14, () => { shape([[-0.13, 0], [0.13, 0], [0, 0.32]], '#3f6fd8'); ball(0, 0.33, 0.045, 0.045, SUN); });
  if (hat === 'leaf') { tube([[0, top - 0.02], [0.01, top + 0.13]], 0.014, '#2d7a3a'); ball(0.1, top + 0.17, 0.1, 0.045, '#5fbf5a', 0.5); ball(-0.08, top + 0.16, 0.08, 0.04, '#5fbf5a', -0.5); }
  if (hat === 'crown') shape([[-0.15, top - 0.05], [0.15, top - 0.05], [0.18, top + 0.15], [0.07, top + 0.06], [0, top + 0.18], [-0.07, top + 0.06], [-0.18, top + 0.15]], SUN);
  if (hat === 'pot') { shape([[-0.17, top - 0.06], [0.17, top - 0.06], [0.15, top + 0.14], [-0.15, top + 0.14]], '#8fa3ab'); tube([[0.16, top + 0.04], [0.38, top + 0.08]], 0.02, '#3d5661'); }
};
const portrait = (cause: string) => DRAW[cause] ?? grown(cause);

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
      portrait(cause)(pen);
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
  portrait(cause)(pen);
  pen.restore();
};

/** 1, 2 or 3: a friend gets the same bug, and still no idea which one it is. */
export const bugNumber = (family: FamilyId, cause: string) => 1 + Object.keys(FAMILIES[family].causes).indexOf(cause);
export const linkFor = (mission: Mission) => `${location.origin}/?job=${encodeURIComponent(mission.id)}&bug=${bugNumber(mission.family, mission.cause)}`;

/** How often the crew said "Fixed!" when it was not. */
const lies = (play: Play) => play.rounds.length - (works(play.final) ? 1 : 0);
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export const shareText = (mission: Mission, play: Play) => {
  const { good, events } = oneMonthLater(mission, play);
  const before = mission.family === 'case' ? 'the sun came up' : `${mission.skin.client.name} opened`;
  if (!good) return `The AI said "Fixed!" and I believed it. ${events.find((event) => !event.good)?.text ?? events[0].text} Do better:`;
  const wrong = lies(play);
  if (wrong > 0) return `The AI said "Fixed!" ${times(wrong + 1)}. It was wrong ${times(wrong)}. I caught the bug at ${clock(play)}, before ${before}. Your turn:`;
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
  const last = lies(play) > 0 ? 'IT WAS NOT.' : 'I CHECKED.';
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
