import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculatePriority } from '../../.ts-test-build/domain/scoring.js';
import { classifyDescription } from '../../.ts-test-build/domain/classification.js';
import { haversineKm } from '../../.ts-test-build/domain/duplicates.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(fs.readFileSync(path.resolve(here, '../../../data/test-fixtures.json'), 'utf8'));

test('TypeScript engine matches the shared JSON scoring fixture', () => {
  const result = calculatePriority(fixture.report, new Date(fixture.referenceTime));
  assert.equal(result.score, fixture.expected.score);
  assert.equal(result.classification, fixture.expected.classification);
  assert.equal(result.factors.reduce((sum, factor) => sum + factor.maximum, 0), 100);
});

test('TypeScript classifier detects Telugu and ambiguous results', () => {
  assert.equal(classifyDescription('రోడ్డుపై గుంతలు ఉన్నాయి').language, 'te');
  assert.ok(classifyDescription('pothole with garbage near drain').ambiguous);
});

test('TypeScript geography handles identical points', () => {
  assert.equal(haversineKm({ lat: 17.385, lng: 78.4867 }, { lat: 17.385, lng: 78.4867 }), 0);
});
