import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, calculatePriority, haversineKm, findDuplicateCandidates } from '../../public/algorithms.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(fs.readFileSync(path.resolve(here, '../../../data/test-fixtures.json'), 'utf8'));

test('classifies English pothole language', () => assert.equal(classify('A pothole near the school').primary, 'Potholes'));
test('detects Telugu language', () => assert.equal(classify('రోడ్డుపై పెద్ద గుంతలు ఉన్నాయి').language, 'te'));
test('detects Hindi language', () => assert.equal(classify('सड़क पर गड्ढा है').language, 'hi'));
test('preserves ambiguous multi-category matches', () => assert.ok(classify('Pothole with garbage blocking the drain').candidates.length >= 2));
test('matches cross-language scoring fixture deterministically', () => {
  const reference = new Date(fixture.referenceTime);
  const result = calculatePriority(fixture.report, reference);
  assert.equal(result.score, fixture.expected.score);
  assert.equal(result.classification, fixture.expected.classification);
  assert.equal(result.factors.reduce((a, b) => a + b.maximum, 0), 100);
});
test('Haversine distance returns near zero for identical coordinates', () => {
  const point = { lat: 17.385, lng: 78.4867 };
  assert.equal(haversineKm(point, point), 0);
});
test('duplicate engine suggests candidates but does not mutate observations', () => {
  const a = { ...fixture.report, id: 'A' };
  const b = { ...fixture.report, id: 'B', title: 'Similar blocked drain', lat: 17.3851, lng: 78.4868 };
  const results = findDuplicateCandidates(a, [b], 'A');
  assert.equal(results.length, 1);
  assert.equal(a.id, 'A');
  assert.equal(b.id, 'B');
});
