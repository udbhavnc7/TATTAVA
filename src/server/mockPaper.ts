import type { PYQ, TopicImportance } from './db.js';

// Leave room for custom papers beyond the 20/50/100 presets, but bound the table.
export const MAX_PAPER_MARKS = 1000;

interface Selection {
  score: number;
  question?: PYQ;
  previous?: Selection;
}

export function assembleMockPaper(
  subjectId: string,
  totalMarks: unknown,
  pool: PYQ[],
  importance: Pick<TopicImportance, 'topic_id' | 'frequency_count'>[],
) {
  const target = typeof totalMarks === 'string' && /^\d+$/.test(totalMarks)
    ? Number(totalMarks)
    : totalMarks;
  if (typeof target !== 'number' || !Number.isInteger(target) || target < 1 || target > MAX_PAPER_MARKS) {
    return null;
  }

  const weights = new Map(importance.map(t => [t.topic_id, t.frequency_count * 5 + 10]));
  const byId = new Map<string, PYQ[]>();
  for (const q of pool) {
    if (q.subject_id !== subjectId || !q.id) continue;
    if (!Number.isInteger(q.marks) || q.marks < 1 || q.marks > target) continue;
    const group = byId.get(q.id);
    if (group) group.push(q);
    else byId.set(q.id, [q]);
  }

  // Vary equally weighted papers without changing which scores or totals win.
  const groups = Array.from(byId.values());
  for (let i = groups.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [groups[i], groups[j]] = [groups[j], groups[i]];
  }

  // Keep the most important selection for each reachable total. Read from the
  // previous row so even conflicting copies of one ID cannot be used together.
  const best: (Selection | undefined)[] = new Array(target + 1);
  best[0] = { score: 0 };
  for (const group of groups) {
    const before = best.slice();
    for (const q of group) {
      // Weight by marks so many short questions have no automatic advantage.
      const score = (weights.get(q.topic_id) ?? 5) * q.marks;
      for (let total = q.marks; total <= target; total++) {
        const previous = before[total - q.marks];
        if (!previous) continue;
        const candidate = previous.score + score;
        if (!best[total] || candidate > best[total].score) {
          best[total] = { score: candidate, question: q, previous };
        }
      }
    }
  }

  let assembled = target;
  while (!best[assembled]) assembled--;
  const questions: PYQ[] = [];
  for (let pick = best[assembled]; pick?.question; pick = pick.previous) {
    questions.push(pick.question);
  }

  return { assembled_marks: assembled, target_marks: target, questions: questions.reverse() };
}
