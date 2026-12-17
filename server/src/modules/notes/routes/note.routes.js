import { Router } from 'express';
import {
  createNote,
  getNotes,
  updateNote,
  deleteNote,
  archiveNote,
  togglePin,
} from '../controllers/note.controller.js';
import { auth } from '../../../middleware/auth.middleware.js';
import { validate } from '../../../middleware/validate.middleware.js';
import { createNoteSchema, updateNoteSchema } from '../validations/note.validator.js';

const router = Router();

router.use(auth);

router.post('/', validate(createNoteSchema), createNote);
router.get('/', getNotes);
router.put('/:id', validate(updateNoteSchema), updateNote);
router.delete('/:id', deleteNote);
router.patch('/:id/archive', archiveNote);
router.patch('/:id/pin', togglePin);
router.patch('/:id/unpin', togglePin);

export default router;