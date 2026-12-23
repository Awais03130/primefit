import mongoose from 'mongoose';

const { Schema, model, Types } = mongoose;
const ref = (name) => ({ type: Types.ObjectId, ref: name });
const ts = { timestamps: true };

// ---------- Users and profile ----------
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['member', 'coach', 'owner'], default: 'member', index: true },
    phone: { type: String, trim: true },
    memberCode: { type: String, unique: true, sparse: true },
    coachId: { ...ref('User'), index: true },
    isDemo: { type: Boolean, default: false },
    // false until the member types the code from their sign-up email. Accounts made before
    // codes existed, and accounts the owner creates, have no value and count as verified.
    emailVerified: { type: Boolean },
    // Browsers that passed an email code. Only a SHA-256 hash of each browser's token is kept.
    trustedDevices: {
      type: [{ _id: false, hash: String, label: String, createdAt: Date, lastUsedAt: Date }],
      select: false,
      default: undefined,
    },
  },
  ts,
);
userSchema.index({ name: 'text', email: 'text', phone: 'text', memberCode: 'text' });

// One active 6-digit code per user and purpose. The code itself is never stored, only an HMAC.
const authCodeSchema = new Schema(
  {
    userId: { ...ref('User'), required: true },
    purpose: { type: String, enum: ['signup', 'login', 'reset'], required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    sentAt: { type: Date, required: true },
    sendsThisHour: { type: Number, default: 1 },
    hourStartedAt: { type: Date, required: true },
  },
  ts,
);
authCodeSchema.index({ userId: 1, purpose: 1 }, { unique: true });
// Mongo removes old codes about a day after they expire.
authCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

const profileSchema = new Schema(
  {
    userId: { ...ref('User'), required: true, unique: true },
    dob: Date,
    sex: { type: String, enum: ['male', 'female'] },
    heightCm: Number,
    weightKg: Number,
    activity: { type: String, enum: ['sedentary', 'light', 'moderate', 'active'] },
    goal: { type: String, enum: ['lose', 'maintain', 'gain'] },
    weeklyBudgetPKR: Number,
    mealsPerDay: { type: Number, min: 3, max: 5 },
    trainingDaysPerWeek: { type: Number, min: 3, max: 6, default: 3 },
    restrictions: { type: [String], default: [] },
    customRestrictions: { type: [String], default: [] },
    photoUrl: String,
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

const weightEntrySchema = new Schema(
  {
    userId: { ...ref('User'), required: true },
    weightKg: { type: Number, required: true },
    date: { type: String, required: true }, // Karachi day
    isDemo: { type: Boolean, default: false },
  },
  ts,
);
weightEntrySchema.index({ userId: 1, date: 1 });

// ---------- Membership and attendance ----------
const membershipPlanSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    pricePKR: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

const membershipSchema = new Schema(
  {
    userId: { ...ref('User'), required: true, index: true },
    planId: { ...ref('MembershipPlan'), required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true, index: true },
    status: { type: String, enum: ['active', 'expired', 'frozen'], default: 'active', index: true },
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

const attendanceSchema = new Schema(
  {
    userId: { ...ref('User'), required: true },
    date: { type: String, required: true }, // Karachi day
    checkedInAt: { type: Date, default: Date.now },
    method: { type: String, enum: ['qr', 'manual'], required: true },
    checkedInBy: ref('User'),
    isDemo: { type: Boolean, default: false },
  },
  ts,
);
attendanceSchema.index({ userId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: 1 });

// ---------- Food and meals ----------
const foodSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    aliases: { type: [String], default: [] },
    category: { type: String, required: true, index: true },
    servingDescription: { type: String, required: true },
    servingGrams: { type: Number, required: true, min: 1 },
    calories: { type: Number, required: true, min: 0 },
    protein: { type: Number, required: true, min: 0 },
    carbs: { type: Number, required: true, min: 0 },
    fat: { type: Number, required: true, min: 0 },
    pricePKR: { type: Number, required: true, min: 0 },
    dietTags: { type: [String], default: [] },
    isMainDish: { type: Boolean, default: false },
    verified: { type: Boolean, default: false },
  },
  ts,
);
foodSchema.index({ name: 1 });
foodSchema.index({ aliases: 1 });

const nutrientItem = {
  foodId: ref('Food'),
  name: String,
  servings: Number,
  calories: Number,
  protein: Number,
  carbs: Number,
  fat: Number,
};

const mealLogSchema = new Schema(
  {
    userId: { ...ref('User'), required: true },
    date: { type: String, required: true },
    mealType: { type: String, enum: ['breakfast', 'lunch', 'dinner', 'snack'], required: true },
    sourceText: String,
    items: [nutrientItem],
    totals: { calories: Number, protein: Number, carbs: Number, fat: Number },
    isDemo: { type: Boolean, default: false },
  },
  ts,
);
mealLogSchema.index({ userId: 1, date: 1 });

// ---------- Plans ----------
const planItem = {
  foodId: ref('Food'),
  name: String,
  servings: Number,
  calories: Number,
  protein: Number,
  carbs: Number,
  fat: Number,
  pricePKR: Number,
  serving: String, // the food's standard portion, e.g. "1 roti" or "1 bowl"
  wholeOnly: Boolean, // pieces are served whole, bowls and cups can be halves
  verified: Boolean, // older plans only
};

const dietPlanSchema = new Schema(
  {
    userId: { ...ref('User'), required: true, index: true },
    status: { type: String, enum: ['draft', 'approved', 'rejected', 'superseded'], default: 'draft', index: true },
    targets: { calories: Number, protein: Number, carbs: Number, fat: Number },
    tdee: Number,
    days: [
      {
        day: Number,
        meals: [{ mealType: String, targetCalories: Number, items: [planItem] }],
        totals: { calories: Number, protein: Number, carbs: Number, fat: Number, pricePKR: Number },
      },
    ],
    weeklyCostPKR: Number,
    budgetPKR: Number,
    withinBudget: Boolean,
    lowestFeasibleCostPKR: Number,
    warnings: [String],
    coachNote: String,
    seed: Number,
    createdBy: ref('User'),
    approvedBy: ref('User'),
    approvedAt: Date,
    rejectionReason: String,
    version: { type: Number, default: 1 },
    pdfUrl: String,
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

const exerciseSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    muscleGroup: String,
    equipment: String,
    type: { type: String, enum: ['upper', 'lower'], required: true },
    pattern: { type: String, enum: ['push', 'pull', 'legs', 'core'] },
    defaultRepMin: { type: Number, default: 8 },
    defaultRepMax: { type: Number, default: 12 },
  },
  ts,
);

const workoutPlanSchema = new Schema(
  {
    userId: { ...ref('User'), required: true, index: true },
    status: { type: String, enum: ['draft', 'approved', 'rejected', 'superseded'], default: 'draft', index: true },
    daysPerWeek: Number,
    template: String,
    days: [
      {
        name: String,
        exercises: [{ exerciseId: ref('Exercise'), name: String, type: { type: String }, sets: Number, repMin: Number, repMax: Number }],
      },
    ],
    coachNote: String,
    createdBy: ref('User'),
    approvedBy: ref('User'),
    approvedAt: Date,
    rejectionReason: String,
    version: { type: Number, default: 1 },
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

const workoutLogSchema = new Schema(
  {
    userId: { ...ref('User'), required: true },
    date: { type: String, required: true },
    dayName: String,
    entries: [
      {
        exerciseId: ref('Exercise'),
        name: String,
        sets: [{ reps: Number, weightKg: Number }],
      },
    ],
    isDemo: { type: Boolean, default: false },
  },
  ts,
);
workoutLogSchema.index({ userId: 1, date: -1 });

const nextTargetSchema = new Schema(
  {
    userId: { ...ref('User'), required: true },
    exerciseId: { ...ref('Exercise'), required: true },
    weightKg: Number,
    reps: Number,
    source: { type: String, enum: ['rule', 'coach'], default: 'rule' },
    flag: String, // e.g. 'stalled'
    note: String,
    overriddenBy: ref('User'),
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: 'updatedAt' } },
);
nextTargetSchema.index({ userId: 1, exerciseId: 1 }, { unique: true });

// ---------- Risk, outreach, chat ----------
const riskScoreSchema = new Schema(
  {
    userId: { ...ref('User'), required: true, unique: true },
    score: Number,
    level: { type: String, enum: ['low', 'medium', 'high', 'not_scored'] },
    reasons: [String],
    computedAt: Date,
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

const outreachSchema = new Schema(
  {
    memberId: { ...ref('User'), required: true, index: true },
    coachId: { ...ref('User'), index: true },
    text: { type: String, required: true },
    reason: String,
    // approved = waiting for n8n to send it, sending = n8n has picked it up.
    status: { type: String, enum: ['pending', 'approved', 'sending', 'rejected', 'sent', 'failed'], default: 'pending', index: true },
    claimedAt: Date,
    approvedBy: ref('User'),
    rejectionReason: String,
    sentAt: Date,
    error: String,
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

const chatMessageSchema = new Schema(
  {
    userId: { ...ref('User'), required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, required: true },
    foodIds: [ref('Food')],
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

// ---------- Uploads and logs ----------
const uploadSchema = new Schema(
  {
    ownerId: { ...ref('User'), required: true, index: true },
    url: { type: String, required: true },
    publicId: String,
    resourceType: String,
    kind: { type: String, enum: ['profile', 'progress', 'document'], required: true },
    originalName: String,
    isDemo: { type: Boolean, default: false },
  },
  ts,
);

const emailLogSchema = new Schema(
  {
    to: String,
    type: String,
    status: { type: String, enum: ['sent', 'failed', 'skipped'] },
    via: { type: String, enum: ['backend', 'n8n'], default: 'backend' },
    error: String,
  },
  ts,
);

const aiCallLogSchema = new Schema(
  {
    userId: ref('User'),
    kind: { type: String, enum: ['parse', 'chat', 'support'] },
    success: Boolean,
    tokens: Number,
    error: String,
  },
  ts,
);
aiCallLogSchema.index({ userId: 1, kind: 1, createdAt: -1 });

export const User = model('User', userSchema);
export const Profile = model('Profile', profileSchema);
export const WeightEntry = model('WeightEntry', weightEntrySchema);
export const MembershipPlan = model('MembershipPlan', membershipPlanSchema);
export const Membership = model('Membership', membershipSchema);
export const Attendance = model('Attendance', attendanceSchema);
export const Food = model('Food', foodSchema);
export const MealLog = model('MealLog', mealLogSchema);
export const DietPlan = model('DietPlan', dietPlanSchema);
export const Exercise = model('Exercise', exerciseSchema);
export const WorkoutPlan = model('WorkoutPlan', workoutPlanSchema);
export const WorkoutLog = model('WorkoutLog', workoutLogSchema);
export const NextTarget = model('NextTarget', nextTargetSchema);
export const RiskScore = model('RiskScore', riskScoreSchema);
export const OutreachMessage = model('OutreachMessage', outreachSchema);
export const ChatMessage = model('ChatMessage', chatMessageSchema);
export const Upload = model('Upload', uploadSchema);
export const EmailLog = model('EmailLog', emailLogSchema);
export const AiCallLog = model('AiCallLog', aiCallLogSchema);
export const AuthCode = model('AuthCode', authCodeSchema);

// One-time data fixes that run at start-up, recorded so each runs once.
const migrationSchema = new Schema({ key: { type: String, required: true, unique: true }, ranAt: { type: Date, default: Date.now } });
export const Migration = model('Migration', migrationSchema);
