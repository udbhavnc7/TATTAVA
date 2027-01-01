import assert from 'node:assert/strict';
import test from 'node:test';
import type { PYQ } from './db.js';
import { assembleMockPaper, MAX_PAPER_MARKS } from './mockPaper.js';

function question(id: string, marks: number, subject = 'math'): PYQ {
  return {
    id, marks, subject_id: subject, topic_id: id,
    question_text: id, year: 2025, difficulty: 'medium',
  };
}

function assemble(marks: number[], target: number) {
  const pool = marks.map((value, i) => question(String(i), value));
  const paper = assembleMockPaper('math', target, pool, []);
  assert.ok(paper);
  assert.equal(paper.target_marks, target);
  assert.equal(paper.assembled_marks, paper.questions.reduce((sum, q) => sum + q.marks, 0));
  assert.equal(new Set(paper.questions.map(q => q.id)).size, paper.questions.length);
  return paper;
}

test('skips the ten-mark question to reach exactly 20', () => {
  const paper = assemble([10, 6, 6, 6, 2], 20);
  assert.equal(paper.assembled_marks, 20);
  assert.deepEqual(paper.questions.map(q => q.marks).sort(), [2, 6, 6, 6]);
});

test('uses the highest attainable total below an impossible target', () => {
  assert.equal(assemble([10, 6, 6, 6], 19).assembled_marks, 18);
  assert.equal(assemble([10], 6).assembled_marks, 0);
  assert.deepEqual(assemble([], 20).questions, []);
});

test('allows equal marks for different IDs but never repeats an ID or mixes subjects', () => {
  const paper = assembleMockPaper('math', 20, [
    question('a', 6), question('a', 6), question('b', 6), question('c', 8, 'physics'),
  ], []);
  assert.equal(paper?.assembled_marks, 12);
  assert.deepEqual(paper.questions.map(q => q.id).sort(), ['a', 'b']);
});

test('prefers important topics among equal totals without sacrificing an exact sum', () => {
  const topics = [{ topic_id: 'popular', frequency_count: 8 }];
  const pool = [question('first', 10), question('popular', 10), question('other', 6)];
  assert.equal(assembleMockPaper('math', 10, pool, topics)?.questions[0].id, 'popular');
  const alternatives = [question('popular', 10), question('a', 6), question('b', 6)];
  assert.equal(assembleMockPaper('math', 12, alternatives, topics)?.assembled_marks, 12);
});

test('fills the 50 and 100 mark presets and accepts other whole-mark questions', () => {
  for (const target of [50, 100]) {
    assert.equal(assemble(Array(10).fill(10), target).assembled_marks, target);
  }
  assert.equal(assemble([7, 5, 3, 0, -1, 2.5, NaN], 10).assembled_marks, 10);
});

test('rejects invalid or excessive targets before allocating the selection table', () => {
  for (const target of [0, -1, 1.5, NaN, Infinity, MAX_PAPER_MARKS + 1, 1e12, '', 'bad', null, true, [20]]) {
    assert.equal(assembleMockPaper('math', target, [], []), null);
  }
});
