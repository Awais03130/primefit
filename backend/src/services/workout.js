import { PROGRESSION } from '../config/rules.js';

// Rule-based templates: 3 days full body, 4 days upper/lower, 5-6 days push/pull/legs.
const TEMPLATES = {
  fullBody: [
    { name: 'Full body A', picks: [['legs', 'quads'], ['push', 'chest'], ['pull', 'back'], ['legs', 'hamstrings'], ['core', 'core']] },
    { name: 'Full body B', picks: [['legs', 'hamstrings'], ['push', 'shoulders'], ['pull', 'back'], ['legs', 'quads'], ['pull', 'biceps']] },
    { name: 'Full body C', picks: [['legs', 'quads'], ['push', 'chest'], ['pull', 'back'], ['legs', 'glutes'], ['push', 'triceps']] },
  ],
  upperLower: [
    { name: 'Upper A', picks: [['push', 'chest'], ['pull', 'back'], ['push', 'shoulders'], ['pull', 'biceps'], ['push', 'triceps']] },
    { name: 'Lower A', picks: [['legs', 'quads'], ['legs', 'hamstrings'], ['legs', 'glutes'], ['legs', 'calves'], ['core', 'core']] },
    { name: 'Upper B', picks: [['pull', 'back'], ['push', 'chest'], ['pull', 'back'], ['push', 'shoulders'], ['pull', 'biceps']] },
    { name: 'Lower B', picks: [['legs', 'hamstrings'], ['legs', 'quads'], ['legs', 'glutes'], ['legs', 'calves'], ['core', 'core']] },
  ],
  ppl: [
    { name: 'Push', picks: [['push', 'chest'], ['push', 'shoulders'], ['push', 'chest'], ['push', 'triceps'], ['push', 'shoulders']] },
    { name: 'Pull', picks: [['pull', 'back'], ['pull', 'back'], ['pull', 'back'], ['pull', 'biceps'], ['pull', 'biceps']] },
    { name: 'Legs', picks: [['legs', 'quads'], ['legs', 'hamstrings'], ['legs', 'quads'], ['legs', 'glutes'], ['legs', 'calves']] },
  ],
};

export function templateFor(daysPerWeek) {
  if (daysPerWeek <= 3) return { key: 'fullBody', label: '3-day full body', days: TEMPLATES.fullBody };
  if (daysPerWeek === 4) return { key: 'upperLower', label: '4-day upper and lower', days: TEMPLATES.upperLower };
  const days = [];
  for (let i = 0; i < daysPerWeek; i += 1) {
    const base = TEMPLATES.ppl[i % 3];
    days.push({ ...base, name: daysPerWeek === 6 ? `${base.name} ${i < 3 ? 'A' : 'B'}` : base.name });
  }
  return { key: 'ppl', label: `${daysPerWeek}-day push, pull, legs`, days };
}

export function generateWorkoutPlan({ exercises, daysPerWeek, goal }) {
  const tpl = templateFor(daysPerWeek);
  const sets = goal === 'gain' ? 4 : 3;
  const used = new Map();
  const days = tpl.days.map((day) => {
    const chosen = [];
    for (const [pattern, muscle] of day.picks) {
      const pool = exercises
        .filter((e) => e.pattern === pattern && e.muscleGroup === muscle && !chosen.some((c) => String(c.exerciseId) === String(e._id)))
        .sort((a, b) => (used.get(String(a._id)) || 0) - (used.get(String(b._id)) || 0) || a.name.localeCompare(b.name));
      // Least-used exercise first, so repeated muscle groups get variety across the week.
      const pick = pool[0];
      if (!pick) continue;
      used.set(String(pick._id), (used.get(String(pick._id)) || 0) + 1);
      chosen.push({
        exerciseId: pick._id,
        name: pick.name,
        type: pick.type,
        sets,
        repMin: pick.defaultRepMin,
        repMax: pick.defaultRepMax,
      });
    }
    return { name: day.name, exercises: chosen };
  });
  return { template: tpl.label, daysPerWeek, days };
}

/**
 * Progressive overload rule from section 6.4.
 * sessions: most recent first, each { sets: [{ reps, weightKg }] } for one exercise.
 */
export function nextTarget({ sessions, repMin, repMax, type }) {
  if (!sessions.length) return null;
  const last = sessions[0];
  const workingWeight = Math.max(...last.sets.map((s) => Number(s.weightKg) || 0));
  const allTop = (s) => s.sets.length > 0 && s.sets.every((x) => x.reps >= repMax);
  const allFail = (s) => s.sets.length > 0 && s.sets.every((x) => x.reps < repMin);
  const lastTwo = sessions.slice(0, PROGRESSION.sessionsToConfirm);
  const confirmed = lastTwo.length === PROGRESSION.sessionsToConfirm;

  if (confirmed && lastTwo.every(allTop)) {
    const inc = type === 'lower' ? PROGRESSION.lowerIncrementKg : PROGRESSION.upperIncrementKg;
    return { weightKg: workingWeight + inc, reps: repMin, flag: null, rule: 'increase' };
  }
  if (confirmed && lastTwo.every(allFail)) {
    return { weightKg: workingWeight, reps: repMin, flag: 'stalled', rule: 'stalled' };
  }
  const lowest = Math.min(...last.sets.map((x) => x.reps));
  return { weightKg: workingWeight, reps: Math.min(repMax, Math.max(repMin, lowest + 1)), flag: null, rule: 'add_rep' };
}
