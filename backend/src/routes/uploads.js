import { Router } from 'express';
import multer from 'multer';
import { Upload, Profile } from '../models/index.js';
import { requireAuth, assertMemberAccess } from '../middleware/auth.js';
import { validId } from '../middleware/common.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { uploadBuffer, deleteAsset } from '../services/storage.js';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) return cb(new HttpError(400, 'Only JPG, PNG, WEBP images and PDF files are allowed'));
    return cb(null, true);
  },
});

const router = Router();
router.use(requireAuth);

router.post(
  '/',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose a file to upload');
    const kind = ['profile', 'progress', 'document'].includes(req.body.kind) ? req.body.kind : 'document';
    if (kind !== 'document' && req.file.mimetype === 'application/pdf') throw new HttpError(400, 'Profile and progress photos must be images');
    if (req.user.role !== 'member' && kind === 'progress') throw new HttpError(403, 'Only members upload progress photos');
    const result = await uploadBuffer(req.file.buffer, { kind, mimetype: req.file.mimetype });
    const doc = await Upload.create({
      ownerId: req.user._id,
      url: result.secure_url,
      publicId: result.public_id,
      resourceType: result.resource_type,
      kind,
      originalName: req.file.originalname?.slice(0, 120),
    });
    if (kind === 'profile') await Profile.updateOne({ userId: req.user._id }, { $set: { photoUrl: result.secure_url } }, { upsert: true });
    res.status(201).json({ upload: doc });
  }),
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const ownerId = req.query.userId && req.user.role !== 'member' ? req.query.userId : req.user._id;
    if (String(ownerId) !== String(req.user._id)) await assertMemberAccess(req.user, ownerId);
    const filter = { ownerId };
    if (req.query.kind) filter.kind = req.query.kind;
    res.json({ items: await Upload.find(filter).sort({ createdAt: -1 }).limit(200).lean() });
  }),
);

router.delete(
  '/:id',
  validId(),
  asyncHandler(async (req, res) => {
    const doc = await Upload.findById(req.params.id);
    if (!doc) throw new HttpError(404, 'File not found');
    if (String(doc.ownerId) !== String(req.user._id) && req.user.role !== 'owner') throw new HttpError(403, 'You can only delete your own files');
    if (doc.publicId && !doc.isDemo) {
      try {
        await deleteAsset(doc.publicId, doc.resourceType);
      } catch (e) {
        if (e.status !== 503) throw e;
      }
    }
    await doc.deleteOne();
    res.json({ ok: true });
  }),
);

export default router;
