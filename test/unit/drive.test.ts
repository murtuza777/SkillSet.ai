import { describe, expect, it } from 'vitest';

import { alongRoad, drive, newVan, Pilot } from '@/world/drive';
import { isRoad, isWater, letter, MAP, middle, roadPiece, START, STOPS, tileAt, way, WIDE } from '@/world/town-map';

const step = 1 / 60;

describe('the town', () => {
  it('is a full rectangle', () => { expect(MAP.every((row) => row.length === WIDE)).toBe(true); });

  it('has a road in front of every client, and a way there from the studio', () => {
    for (const { road } of Object.values(STOPS)) {
      expect(isRoad(...road)).toBe(true);
      expect(way(START, road).length).toBeGreaterThan(1);
    }
  });

  it('finds the tile it came from', () => {
    for (const tile of [[0, 0], [7, 9], [14, 12]] as [number, number][]) expect(tileAt(...middle(tile))).toEqual(tile);
  });

  it('uses the right road piece', () => {
    expect(roadPiece(5, 5).piece).toBe('road_junction');
    expect(roadPiece(1, 1).piece).toBe('road_corner_curved');
    expect(roadPiece(3, 1)).toEqual({ piece: 'road_straight', turns: 1 });
  });
});

describe('the van', () => {
  it('gets going fast and stops at a wall', () => {
    const van = newVan(middle(START), Math.PI / 2);
    for (let i = 0; i < 54; i++) drive(van, { x: 1, z: 0 }, step);
    expect(van.vx).toBeGreaterThan(4.5);
    const north = newVan(middle(START), Math.PI);
    let hit = 0;
    for (let i = 0; i < 90; i++) hit = Math.max(hit, drive(north, { x: 0, z: -1 }, step)?.hard ?? 0);
    expect(hit).toBeGreaterThan(1);
    expect(letter(...tileAt(north.x, north.z))).toBe('#');
  });

  it('falls into the sea when you drive off the pier', () => {
    const van = newVan(middle([8, 10]), 0);
    for (let i = 0; i < 200 && !van.wet; i++) drive(van, { x: 0, z: 1 }, step);
    // The pier ends in water.
    expect(van.wet).toBeGreaterThan(0);
    expect(isWater(...tileAt(van.x, van.z))).toBe(true);
  });

  it('keeps to the right lane by itself', () => {
    const [x, z] = middle([3, 9]);
    const van = newVan([x, z - 0.6], Math.PI / 2);
    for (let i = 0; i < 90; i++) drive(van, alongRoad(van, { x: 1, z: 0.1 }), step);
    expect(van.z - z).toBeGreaterThan(0.15);
    expect(van.z - z).toBeLessThan(0.7);
  });

  it('drives itself to every client without leaving the road', () => {
    for (const { road, person } of Object.values(STOPS)) {
      const van = newVan(middle(START), Math.PI / 2);
      const pilot = new Pilot(van, road);
      let time = 0;
      while (!pilot.done && time < 20) { drive(van, pilot.steer(van), step); time += step; expect(isRoad(...tileAt(van.x, van.z))).toBe(true); }
      expect(pilot.done).toBe(true);
      expect(time).toBeLessThan(12);
      expect(Math.hypot(van.x - person[0], van.z - person[1])).toBeLessThan(2.4);
    }
  });
});
