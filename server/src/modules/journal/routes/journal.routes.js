import { Router } from 'express';
import {
  createEntry,
  getEntries,
  getMoodTrend,
  updateEntry,
  deleteEntry,
  getTags,
} from '../controllers/journal.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { createJournalEntrySchema, updateJournalEntrySchema } from '../validations/journal.validator.js';

const router = Router();

router.use(auth);

router.post('/', validate(createJournalEntrySchema), createEntry);
router.get('/', getEntries);
router.get('/mood-trend', getMoodTrend);
router.get('/tags', getTags);
router.put('/:id', validate(updateJournalEntrySchema), updateEntry);
router.delete('/:id', deleteEntry);

export default router;