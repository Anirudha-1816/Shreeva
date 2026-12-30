import mongoose from 'mongoose';

const timeBlockSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 80 },
  startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  description: { type: mongoose.Schema.Types.Mixed },
}, { _id: false });

const dayPlanTemplateSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  blocks: { type: [timeBlockSchema], required: true, validate: (blocks) => blocks.length > 0 },
}, { timestamps: true });

dayPlanTemplateSchema.index({ userId: 1, name: 1 }, { unique: true });

export const DayPlanTemplate = mongoose.model('DayPlanTemplate', dayPlanTemplateSchema);

const dayPlanBlockSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 80 },
  startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
  description: { type: mongoose.Schema.Types.Mixed },
}, { _id: false });

const dayPlanSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  dateKey: {
    type: String,
    required: true,
    match: /^\d{4}-\d{2}-\d{2}$/,
  },
  timeZone: { type: String, required: true, trim: true, maxlength: 100 },
  templateId: { type: mongoose.Schema.Types.ObjectId, ref: 'DayPlanTemplate', default: null },
  templateNameSnapshot: { type: String, required: true, trim: true, maxlength: 60 },
  blocks: { type: [dayPlanBlockSchema], required: true },
}, { timestamps: true });

dayPlanSchema.index({ userId: 1, dateKey: 1 }, { unique: true });
dayPlanSchema.index({ userId: 1, 'blocks.taskId': 1 });

export const DayPlan = mongoose.model('DayPlan', dayPlanSchema);
