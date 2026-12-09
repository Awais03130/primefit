import { Router } from 'express';
import { z } from 'zod';
import { Profile, WeightEntry, User } from '../models/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/common.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { ageOn, karachiDay } from '../utils/time.js';
import { PROFILE_BOUNDS } from '../config/rules.js';
import { calculateTargets, missingProfileFields } from '../services/nutrition.js';

const router = Router();
router.use(requireAuth);

const RESTRICTIONS = ['vegetarian', 'no beef', 'dairy-free', 'nut allergy'];

const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().max(20).optional(),
    dob: z.coerce.date().optional(),
    sex: z.enum(['male', 'female']).optional(),
    heightCm: z.coerce.number().min(PROFILE_BOUNDS.minHeightCm, 'Height must be 120 to 230 cm').max(PROFILE_BOUNDS.maxHeightCm, 'Height must be 120 to 230 cm').optional(),
    weightKg: z.coerce.number().min(PROFILE_BOUNDS.minWeightKg, 'Weight must be 30 to 250 kg').max(PROFILE_BOUNDS.maxWeightKg, 'Weight must be 30 to 250 kg').optional(),
    activity: z.enum(['sedentary', 'light', 'moderate', 'active']).optional(),
    goal: z.enum(['lose', 'maintain', 'gain']).optional(),
    weeklyBudgetPKR: z.coerce.number().min(500, 'Budget must be at least PKR 500 a week').max(200000).optional(),
    mealsPerDay: z.coerce.number().int().min(3).max(5).optional(),
    trainingDaysPerWeek: z.coerce.number().int().min(3).max(6).optional(),
    restrictions: z.array(z.enum(RESTRICTIONS)).optional(),
    customRestrictions: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  })
  .refine((d) => {
    if (!d.dob) return true;
    const age = ageOn(d.dob);
    return age >= PROFILE_BOUNDS.minAge && age <= PROFILE_BOUNDS.maxAge;
  }, { message: 'Age must be between 16 and 70', path: ['dob'] });

async function profilePayload(userId) {
  const profile = await Profile.findOne({ userId }).lean();
  const p = profile || {};
  const missing = missingProfileFields(p);
  const calc = missing.length ? null : calculateTargets(p);
  return {
    profile: p,
    complete: missing.length === 0,
    missing,
    age: p.dob ? ageOn(p.dob) : null,
    estimate: calc ? { ok: calc.ok, reasons: calc.reasons, tdee: calc.tdee, targets: calc.targets, underAge: !!calc.underAge } : null,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await profilePayload(req.user._id));
  }),
);

router.put(
  '/',
  validate(profileSchema),
  asyncHandler(async (req, res) => {
    const { name, phone, ...fields } = req.body;
    if (name || phone !== undefined) await User.updateOne({ _id: req.user._id }, { $set: { ...(name ? { name } : {}), ...(phone !== undefined ? { phone } : {}) } });
    const before = await Profile.findOne({ userId: req.user._id }).lean();
    await Profile.findOneAndUpdate({ userId: req.user._id }, { $set: fields }, { upsert: true, setDefaultsOnInsert: true });
    if (fields.weightKg && fields.weightKg !== before?.weightKg) {
      await WeightEntry.findOneAndUpdate(
        { userId: req.user._id, date: karachiDay() },
        { $set: { weightKg: fields.weightKg } },
        { upsert: true },
      );
    }
    res.json(await profilePayload(req.user._id));
  }),
);

router.post(
  '/weight',
  requireRole('member'),
  validate(z.object({ weightKg: z.coerce.number().min(30, 'Weight must be 30 to 250 kg').max(250, 'Weight must be 30 to 250 kg'), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() })),
  asyncHandler(async (req, res) => {
    const date = req.body.date || karachiDay();
    if (date > karachiDay()) throw new HttpError(400, 'Weight date cannot be in the future');
    const entry = await WeightEntry.findOneAndUpdate(
      { userId: req.user._id, date },
      { $set: { weightKg: req.body.weightKg } },
      { upsert: true, new: true },
    );
    const latest = await WeightEntry.findOne({ userId: req.user._id }).sort({ date: -1 }).lean();
    await Profile.updateOne({ userId: req.user._id }, { $set: { weightKg: latest.weightKg } });
    res.status(201).json({ entry });
  }),
);

router.get(
  '/weight',
  asyncHandler(async (req, res) => {
    const items = await WeightEntry.find({ userId: req.user._id }).sort({ date: 1 }).lean();
    res.json({ items });
  }),
);

router.get(
  '/photo',
  asyncHandler(async (req, res) => {
    const p = await Profile.findOne({ userId: req.user._id }).select('photoUrl').lean();
    res.json({ photoUrl: p?.photoUrl || null });
  }),
);

export default router;
