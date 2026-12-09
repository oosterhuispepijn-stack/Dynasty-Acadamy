import { describe, expect, it } from 'vitest';
import { buildLocalMap } from '../../src/logic/geography';
import { placeTownLabels } from '../../src/components/MapScreen';

const FONT = 2.3;

function labelBox(name: string, spot: { x: number; y: number; anchor: string }) {
    const w = name.length * FONT * 0.56;
    const x0 = spot.anchor === 'middle' ? spot.x - w / 2 : spot.anchor === 'start' ? spot.x : spot.x - w;
    return { x0, x1: x0 + w, y0: spot.y - FONT, y1: spot.y + 0.4 };
}

describe('local map labels', () => {
    it('places every town name without two names overlapping', () => {
        let checked = 0;
        for (const region of ['North', 'South', 'East', 'West']) {
            for (const club of ['Dynasty FC', 'Ashford Town', 'Harbour City', 'Westway Rovers', 'Calder Ironworks']) {
                const map = buildLocalMap(region, club, ['Rival A', 'Rival B', 'Rival C']);
                const spots = placeTownLabels(map.towns);
                expect(spots.size).toBe(map.towns.length);
                const boxes = map.towns.map(t => labelBox(t.name, spots.get(t.id)!));
                for (let i = 0; i < boxes.length; i++) {
                    for (let j = i + 1; j < boxes.length; j++) {
                        const a = boxes[i];
                        const b = boxes[j];
                        const hit = a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
                        expect(hit, `${region}/${club}: ${map.towns[i].name} vs ${map.towns[j].name}`).toBe(false);
                    }
                }
                checked += 1;
            }
        }
        expect(checked).toBe(20);
    });
});
