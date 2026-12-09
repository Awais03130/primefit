/* eslint-disable no-await-in-loop */
// Seeds the food database, the exercise library and (unless --only=foods) a full demo gym:
// 1 owner, 2 coaches and 30 members with 60 days of attendance, meals, weights and workouts.
// Every demo record has isDemo=true and is replaced on each run. Real records are never touched.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import {
  User, Profile, WeightEntry, MembershipPlan, Membership, Attendance, Food, MealLog, DietPlan, Exercise,
  WorkoutPlan, WorkoutLog, NextTarget, RiskScore, OutreachMessage, ChatMessage, Upload, EmailLog,
} from '../src/models/index.js';
import { addDays, karachiDay, karachiDayStart } from '../src/utils/time.js';
import { calculateTargets, itemNutrition, sumTotals } from '../src/services/nutrition.js';
import { generateDietPlan } from '../src/services/dietGenerator.js';
import { generateWorkoutPlan, nextTarget } from '../src/services/workout.js';
import { computeRiskForMember } from '../src/services/risk.js';
import { draftOutreachText } from '../src/routes/coach.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const onlyFoods = process.argv.includes('--only=foods');
// The demo accounts' password comes from backend/.env so it is never written in code or shown in the app.
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || '';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261205);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => a + rand() * (b - a);
const round1 = (n) => Math.round(n * 10) / 10;

async function seedFoods() {
  const foods = JSON.parse(readFileSync(path.join(here, 'foods.json'), 'utf8'));
  const ops = foods.map(({ verified, ...f }) => ({
    updateOne: { filter: { name: f.name }, update: { $set: f, $setOnInsert: { verified: verified ?? false } }, upsert: true },
  }));
  await Food.bulkWrite(ops);
  const exercises = JSON.parse(readFileSync(path.join(here, 'exercises.json'), 'utf8'));
  await Exercise.bulkWrite(exercises.map((e) => ({ updateOne: { filter: { name: e.name }, update: { $set: e }, upsert: true } })));
  console.log(`[seed] ${foods.length} foods and ${exercises.length} exercises upserted`);
}

async function wipeDemo() {
  const demoUsers = await User.find({ isDemo: true }).distinct('_id');
  const byUser = { userId: { $in: demoUsers } };
  await Promise.all([
    Profile.deleteMany(byUser), WeightEntry.deleteMany(byUser), Membership.deleteMany(byUser), Attendance.deleteMany(byUser),
    MealLog.deleteMany(byUser), DietPlan.deleteMany(byUser), WorkoutPlan.deleteMany(byUser), WorkoutLog.deleteMany(byUser),
    NextTarget.deleteMany(byUser), RiskScore.deleteMany(byUser), ChatMessage.deleteMany(byUser),
    OutreachMessage.deleteMany({ memberId: { $in: demoUsers } }), Upload.deleteMany({ ownerId: { $in: demoUsers } }),
    MembershipPlan.deleteMany({ isDemo: true }), EmailLog.deleteMany({ to: /@primefit\.demo$/ }),
  ]);
  await User.deleteMany({ isDemo: true });
}

const MEMBER_NAMES = [
  'Ahmed Hassan', 'Ali Raza', 'Hamza Khan', 'Usman Malik', 'Saad Qureshi', 'Muhammad Awais', 'Fahad Mirza', 'Haris Shah',
  'Talha Butt', 'Umer Farooq', 'Hassan Ali', 'Danish Iqbal', 'Kashif Mehmood', 'Waqas Anwar', 'Junaid Akhtar',
  'Shoaib Aslam', 'Adeel Rana', 'Faizan Saeed', 'Rizwan Ahmad', 'Arslan Sheikh', 'Nabeel Khalid', 'Owais Riaz',
  'Taimoor Hayat', 'Salman Yousaf', 'Moiz Naveed', 'Shahzaib Qadir', 'Ammar Sohail', 'Ibrahim Nadeem', 'Areeb Zafar', 'Yasir Hameed',
];

// persona per member index
function personaFor(i) {
  if (i <= 11) return 'steady';
  if (i <= 18) return 'declining';
  if (i <= 22) return 'slipping';
  if (i <= 25) return 'new';
  if (i === 26) return 'expired';
  if (i === 27) return 'frozen';
  if (i === 28) return 'teen';
  return 'incomplete';
}

async function setCreatedAt(model, id, day) {
  const at = new Date(karachiDayStart(day).getTime() + 9 * 3600 * 1000);
  await model.collection.updateOne({ _id: id }, { $set: { createdAt: at, updatedAt: at } });
}

async function main() {
  if (!onlyFoods && DEMO_PASSWORD.length < 8) {
    console.error('[seed] Set DEMO_PASSWORD in backend/.env (at least 8 characters) before seeding the demo gym. Only you should know it.');
    process.exit(1);
  }
  await mongoose.connect(env.mongoUri);
  await seedFoods();
  if (onlyFoods) {
    await mongoose.disconnect();
    return;
  }
  await wipeDemo();
  const today = karachiDay();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const foods = await Food.find({}).lean();
  const foodByName = new Map(foods.map((f) => [f.name, f]));
  const exercises = await Exercise.find({}).lean();

  const owner = await User.create({ name: 'Imran Siddiqui', email: 'owner@primefit.demo', passwordHash, role: 'owner', phone: '0300-1112233', isDemo: true });
  const coaches = await User.insertMany([
    { name: 'Rafay', email: 'coach@primefit.demo', passwordHash, role: 'coach', phone: '0301-2223344', isDemo: true },
    { name: 'Faisal Iqbal', email: 'coach.faisal@primefit.demo', passwordHash, role: 'coach', phone: '0302-3334455', isDemo: true },
  ]);
  for (const u of [owner, ...coaches]) await setCreatedAt(User, u._id, addDays(today, -90));

  const plans = await MembershipPlan.insertMany([
    { name: 'Monthly', durationDays: 30, pricePKR: 4500, isDemo: true },
    { name: 'Quarterly', durationDays: 90, pricePKR: 12000, isDemo: true },
    { name: 'Half-yearly', durationDays: 180, pricePKR: 22000, isDemo: true },
    { name: 'Annual', durationDays: 365, pricePKR: 40000, isDemo: true },
  ]);
  const [monthly, quarterly, halfYear] = plans;

  let created = 0;
  for (let i = 0; i < MEMBER_NAMES.length; i += 1) {
    const persona = personaFor(i);
    const coach = coaches[i % 2];
    const name = MEMBER_NAMES[i];
    const joinOffset = persona === 'new' ? [4, 9, 12][i - 23] : persona === 'incomplete' ? 20 : 60;
    const joinDay = addDays(today, -joinOffset);
    const member = await User.create({
      name,
      email: `member${i + 1}@primefit.demo`,
      passwordHash,
      role: 'member',
      phone: `03${String(10 + (i % 40)).padStart(2, '0')}-${String(1000000 + i * 7919).slice(0, 7)}`,
      memberCode: `PF-${1001 + i}`,
      coachId: coach._id,
      isDemo: true,
    });
    await setCreatedAt(User, member._id, joinDay);
    member.createdAt = karachiDayStart(joinDay);

    // ----- profile -----
    const goal = persona === 'teen' ? 'gain' : ['lose', 'lose', 'gain', 'maintain'][i % 4];
    const heightCm = Math.round(between(165, 186));
    const startWeight = round1(goal === 'lose' ? between(82, 102) : goal === 'gain' ? between(58, 70) : between(68, 80));
    const age = persona === 'teen' ? 17 : Math.round(between(19, 42));
    const dob = new Date(Date.UTC(new Date().getUTCFullYear() - age, Math.floor(rand() * 12), 1 + Math.floor(rand() * 27)));
    const restrictions = i === 5 ? ['no beef'] : i === 8 ? ['vegetarian'] : i === 14 ? ['nut allergy'] : [];
    const profile = persona === 'incomplete'
      ? { userId: member._id, sex: 'male', heightCm, isDemo: true }
      : {
          userId: member._id, dob, sex: 'male', heightCm, weightKg: startWeight,
          activity: pick(['light', 'moderate', 'moderate', 'active']), goal,
          weeklyBudgetPKR: Math.round(between(10, 16)) * 1000, mealsPerDay: pick([3, 3, 4, 5]),
          trainingDaysPerWeek: pick([3, 4, 5]), restrictions, customRestrictions: i === 3 ? ['karela'] : [], isDemo: true,
        };
    await Profile.create(profile);

    // ----- weights (weekly) -----
    let w = startWeight;
    const weightDays = [];
    for (let d = -joinOffset + 1; d <= 0; d += 7) weightDays.push(addDays(today, d));
    if (persona !== 'incomplete') {
      for (const [k, day] of weightDays.entries()) {
        const late = k > weightDays.length - 3;
        let trend = goal === 'lose' ? -0.45 : goal === 'gain' ? 0.3 : 0;
        if (persona === 'declining' && late) trend = goal === 'lose' ? 0.4 : -0.2;
        if (k > 0) w = round1(w + trend + between(-0.25, 0.25));
        await WeightEntry.create({ userId: member._id, weightKg: w, date: day, isDemo: true });
      }
      await Profile.updateOne({ userId: member._id }, { $set: { weightKg: w } });
    }

    // ----- membership -----
    let membership;
    if (persona === 'expired') membership = { planId: monthly._id, startDate: addDays(today, -37), endDate: addDays(today, -8), status: 'expired' };
    else if (persona === 'frozen') membership = { planId: quarterly._id, startDate: addDays(today, -60), endDate: addDays(today, 29), status: 'frozen' };
    else if (i === 3) membership = { planId: monthly._id, startDate: addDays(today, -26), endDate: addDays(today, 3), status: 'active' };
    else if (i === 4 || i === 13) membership = { planId: monthly._id, startDate: addDays(today, -24), endDate: addDays(today, 5), status: 'active' };
    else if (persona === 'new' || persona === 'incomplete') membership = { planId: monthly._id, startDate: joinDay, endDate: addDays(joinDay, 29), status: 'active' };
    else membership = { planId: i % 3 === 0 ? halfYear._id : quarterly._id, startDate: joinDay, endDate: addDays(joinDay, i % 3 === 0 ? 179 : 89), status: 'active' };
    await Membership.create({ userId: member._id, ...membership, isDemo: true });

    // ----- attendance -----
    const visitDays = [];
    for (let d = -joinOffset + 1; d <= 0; d += 1) {
      const day = addDays(today, d);
      let p = 0.6;
      if (persona === 'steady' || persona === 'teen') p = 0.64;
      if (persona === 'declining') p = d < -14 ? 0.72 : 0.06;
      if (persona === 'slipping') p = d < -14 ? 0.62 : 0.4;
      if (persona === 'new') p = 0.7;
      if (persona === 'expired') p = d <= -31 ? 0.45 : 0;
      if (persona === 'frozen') p = d <= -32 ? 0.5 : 0;
      if (persona === 'incomplete') p = 0.3;
      if (persona === 'declining' && d > -8) p = 0;
      if (rand() < p) visitDays.push(day);
    }
    if (persona === 'steady' && i < 6 && !visitDays.includes(today)) visitDays.push(today);
    await Attendance.insertMany(
      visitDays.map((day) => ({
        userId: member._id, date: day, method: rand() < 0.75 ? 'qr' : 'manual', checkedInBy: rand() < 0.5 ? coach._id : owner._id,
        checkedInAt: new Date(karachiDayStart(day).getTime() + between(6, 22) * 3600 * 1000), isDemo: true,
      })),
    );

    // ----- diet plan -----
    const fullProfile = await Profile.findOne({ userId: member._id }).lean();
    const calc = calculateTargets(fullProfile);
    let approvedPlan = null;
    if (calc.ok && !['incomplete'].includes(persona) && !(persona === 'new' && i !== 25)) {
      const result = generateDietPlan({ foods, targets: calc.targets, profile: fullProfile, seed: 100 + i });
      if (result.ok) {
        const unverified = result.plan.unverified;
        const base = {
          userId: member._id, targets: calc.targets, tdee: calc.tdee, days: result.plan.days, weeklyCostPKR: result.plan.weeklyCostPKR,
          budgetPKR: fullProfile.weeklyBudgetPKR, withinBudget: true, seed: 100 + i, createdBy: member._id, isDemo: true,
          warnings: unverified.length ? [`Uses unverified foods: ${unverified.slice(0, 8).join(', ')}`] : [],
        };
        if (persona === 'new' && i === 25) {
          await DietPlan.create({ ...base, status: 'rejected', rejectionReason: 'Too much rice for your goal. Update your activity level and request again.', version: 1 });
        } else {
          approvedPlan = await DietPlan.create({ ...base, status: 'approved', approvedBy: coach._id, approvedAt: karachiDayStart(addDays(joinDay, 2)), version: 1, coachNote: i % 4 === 0 ? 'Drink 3 litres of water daily and keep tea to two cups a day.' : undefined });
        }
      }
    }
    // Pending drafts for the coach approval queue
    if ((i >= 9 && i <= 11) || i === 23 || i === 24) {
      const result = calc.ok ? generateDietPlan({ foods, targets: calc.targets, profile: fullProfile, seed: 500 + i }) : null;
      if (result?.ok) {
        await DietPlan.create({
          userId: member._id, status: 'draft', targets: calc.targets, tdee: calc.tdee, days: result.plan.days, weeklyCostPKR: result.plan.weeklyCostPKR,
          budgetPKR: fullProfile.weeklyBudgetPKR, withinBudget: true, seed: 500 + i, createdBy: member._id, version: approvedPlan ? 2 : 1, isDemo: true,
          warnings: result.plan.unverified.length ? [`Uses unverified foods: ${result.plan.unverified.slice(0, 8).join(', ')}`] : [],
        });
      }
    }

    // ----- workout plan -----
    let workoutPlan = null;
    if (persona !== 'teen' && persona !== 'incomplete' && fullProfile.goal) {
      const gen = generateWorkoutPlan({ exercises, daysPerWeek: fullProfile.trainingDaysPerWeek || 3, goal: fullProfile.goal });
      const status = i === 10 || i === 23 ? 'draft' : 'approved';
      workoutPlan = await WorkoutPlan.create({ userId: member._id, status, ...gen, createdBy: member._id, approvedBy: status === 'approved' ? coach._id : undefined, approvedAt: status === 'approved' ? karachiDayStart(addDays(joinDay, 2)) : undefined, version: 1, isDemo: true });
      if (workoutPlan.status !== 'approved') workoutPlan = null;
    }

    // ----- meal logs -----
    const targetCalories = approvedPlan?.targets.calories || calc.targets?.calories || 2200;
    const genericDay = [
      { mealType: 'breakfast', items: [['Roti (chapati)', 2], ['Boiled egg', 2], ['Doodh patti chai', 1]] },
      { mealType: 'lunch', items: [['Daal chawal', 1], ['Raita', 1]] },
      { mealType: 'dinner', items: [['Chicken salan', 1], ['Roti (chapati)', 2]] },
    ];
    const mealRows = [];
    for (let d = -joinOffset + 1; d <= 0; d += 1) {
      const day = addDays(today, d);
      let p = 0.88;
      if (persona === 'declining') p = d < -10 ? 0.7 : 0.15;
      if (persona === 'slipping') p = d < -7 ? 0.7 : 0.5;
      if (persona === 'expired' || persona === 'frozen') p = d < -14 ? 0.5 : 0.1;
      if (persona === 'incomplete') p = 0.3;
      if (persona === 'new') p = 0.7;
      if (rand() > p) continue;
      const dayIdx = ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
      const planDay = approvedPlan?.days.find((x) => x.day === dayIdx);
      let factor = between(0.93, 1.07);
      if (persona === 'declining' && d > -10) factor = between(1.25, 1.5);
      if (persona === 'slipping' && d > -7) factor = rand() < 0.5 ? between(1.2, 1.35) : between(0.95, 1.05);
      const meals = planDay
        ? planDay.meals.map((m) => ({ mealType: m.mealType, items: m.items.map((it) => [it.name, it.servings]) }))
        : genericDay;
      for (const m of meals) {
        if (persona !== 'steady' && rand() < 0.15) continue;
        const items = m.items
          .map(([n, s]) => {
            const f = foodByName.get(n);
            return f ? itemNutrition(f, Math.max(0.5, Math.round(s * factor * 2) / 2)) : null;
          })
          .filter(Boolean);
        if (!items.length) continue;
        const sourceText = items.map((it) => `${it.servings} ${it.name.replace(/\s*\(.*?\)/g, '').toLowerCase()}`).join(', ');
        mealRows.push({ userId: member._id, date: day, mealType: m.mealType, sourceText, items, totals: sumTotals(items), isDemo: true, createdAt: new Date(karachiDayStart(day).getTime() + 12 * 3600 * 1000) });
      }
    }
    if (mealRows.length) await MealLog.insertMany(mealRows);

    // ----- workout logs with the progression rule -----
    if (workoutPlan) {
      const state = new Map();
      const recent = visitDays.filter((d) => d >= addDays(today, -28)).sort();
      let dayPtr = 0;
      const sessionsBy = new Map();
      for (const day of recent) {
        const pd = workoutPlan.days[dayPtr % workoutPlan.days.length];
        dayPtr += 1;
        const entries = [];
        for (const ex of pd.exercises) {
          const key = String(ex.exerciseId);
          if (!state.has(key)) {
            const isIso = ex.repMin >= 10;
            const startW = ex.type === 'lower' ? (isIso ? 30 : 60) : isIso ? 10 : 35;
            state.set(key, { weightKg: startW, reps: ex.repMin });
          }
          const tgt = state.get(key);
          const stalled = i === 15 && ex === pd.exercises[0];
          const reps = stalled ? Math.max(1, ex.repMin - 2) : Math.min(ex.repMax, tgt.reps + (rand() < 0.3 ? 1 : 0));
          const sets = Array.from({ length: ex.sets }, () => ({ reps, weightKg: tgt.weightKg }));
          entries.push({ exerciseId: ex.exerciseId, name: ex.name, sets });
          const hist = sessionsBy.get(key) || [];
          hist.unshift({ sets });
          sessionsBy.set(key, hist);
          const next = nextTarget({ sessions: hist, repMin: ex.repMin, repMax: ex.repMax, type: ex.type });
          state.set(key, { weightKg: next.weightKg, reps: next.reps, flag: next.flag });
        }
        await WorkoutLog.create({ userId: member._id, date: day, dayName: pd.name, entries, isDemo: true });
      }
      for (const [exerciseId, t] of state.entries()) {
        await NextTarget.create({ userId: member._id, exerciseId, weightKg: t.weightKg, reps: t.reps, source: 'rule', flag: t.flag || null, isDemo: true });
      }
      if (i === 1) {
        const first = workoutPlan.days[0].exercises[0];
        await NextTarget.updateOne(
          { userId: member._id, exerciseId: first.exerciseId },
          { $set: { source: 'coach', note: 'Hold the weight one more week and focus on full depth.', overriddenBy: coach._id } },
        );
      }
    }

    // ----- risk -----
    await computeRiskForMember({ _id: member._id, createdAt: karachiDayStart(joinDay), isDemo: true }, today);
    created += 1;
  }

  // ----- outreach drafts for high-risk members -----
  const high = await RiskScore.find({ level: 'high', isDemo: true }).populate({ path: 'userId', select: 'name coachId', populate: { path: 'coachId', select: 'name' } }).lean();
  for (const [k, r] of high.entries()) {
    const m = r.userId;
    const status = k === 0 ? 'sent' : k === 1 ? 'rejected' : 'pending';
    await OutreachMessage.create({
      memberId: m._id, coachId: m.coachId._id, reason: r.reasons[0], text: draftOutreachText(m.name, m.coachId.name, r.reasons[0]), status,
      sentAt: status === 'sent' ? new Date(Date.now() - 86400000) : undefined, approvedBy: status === 'sent' ? m.coachId._id : undefined,
      rejectionReason: status === 'rejected' ? 'Spoke to him at the front desk already.' : undefined, isDemo: true,
    });
  }

  // ----- a short chat history -----
  const first = await User.findOne({ email: 'member1@primefit.demo' }).lean();
  await ChatMessage.insertMany([
    { userId: first._id, role: 'user', text: 'What should I eat tonight? My protein is low today.', isDemo: true, createdAt: new Date(Date.now() - 3 * 3600 * 1000) },
    { userId: first._id, role: 'assistant', text: 'You have about 450 kcal and 28 g protein left today. Good options: Grilled chicken breast (1 breast, 250 kcal, 46 g protein) or Yogurt (1 cup, 120 kcal, 7 g protein).', foodIds: [foodByName.get('Grilled chicken breast')._id, foodByName.get('Yogurt')._id], isDemo: true, createdAt: new Date(Date.now() - 3 * 3600 * 1000 + 4000) },
  ]);

  console.log(`[seed] demo gym created: 1 owner, 2 coaches, ${created} members`);
  console.log('[seed] sign in with owner@primefit.demo, coach@primefit.demo or member1@primefit.demo, using the DEMO_PASSWORD from backend/.env');
  await mongoose.disconnect();
}

main().catch(async (e) => {
  console.error('[seed] failed:', e);
  await mongoose.disconnect();
  process.exit(1);
});
