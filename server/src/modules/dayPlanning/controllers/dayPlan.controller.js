import { asyncHandler } from '../../../utils/asyncHandler.js';
import * as dayPlanService from '../services/dayPlanService.js';

export const getTemplates = asyncHandler(async (req, res) => {
  const templates = await dayPlanService.getTemplates(req.user._id);
  res.json({ success: true, data: templates });
});

export const createTemplate = asyncHandler(async (req, res) => {
  const template = await dayPlanService.createTemplate(req.user._id, req.body);
  res.status(201).json({ success: true, data: template });
});

export const updateTemplate = asyncHandler(async (req, res) => {
  const template = await dayPlanService.updateTemplate(
    req.user._id,
    req.params.templateId,
    req.body
  );
  res.json({ success: true, data: template });
});

export const updateTemplateBlockDescription = asyncHandler(async (req, res) => {
  const template = await dayPlanService.updateTemplateBlockDescription(
    req.user._id,
    req.params.templateId,
    Number(req.params.blockIndex),
    req.body.description
  );
  res.json({ success: true, data: template });
});

export const deleteTemplate = asyncHandler(async (req, res) => {
  const result = await dayPlanService.deleteTemplate(req.user._id, req.params.templateId);
  res.json({ success: true, data: result });
});

export const getDayPlan = asyncHandler(async (req, res) => {
  const plan = await dayPlanService.getDayPlan(req.user._id, req.params.dateKey);
  res.json({ success: true, data: plan });
});

export const createDayPlan = asyncHandler(async (req, res) => {
  const plan = await dayPlanService.createDayPlan(req.user._id, req.body);
  res.status(201).json({ success: true, data: plan });
});

export const assignTaskToBlock = asyncHandler(async (req, res) => {
  const plan = await dayPlanService.assignTaskToBlock(
    req.user._id,
    req.params.dateKey,
    Number(req.params.blockIndex),
    req.body.taskId
  );
  res.json({ success: true, data: plan });
});

export const updateDayPlanBlockDescription = asyncHandler(async (req, res) => {
  const plan = await dayPlanService.updateDayPlanBlockDescription(
    req.user._id,
    req.params.dateKey,
    Number(req.params.blockIndex),
    req.body.description
  );
  res.json({ success: true, data: plan });
});
