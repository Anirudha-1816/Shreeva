import { z } from 'zod';
import { objectIdSchema } from '../../../utils/requestSchemas.js';

const textColors = new Set([
  'var(--editor-text-red)', 'var(--editor-text-orange)', 'var(--editor-text-yellow)',
  'var(--editor-text-green)', 'var(--editor-text-cyan)', 'var(--editor-text-blue)',
  'var(--editor-text-purple)', 'var(--editor-text-pink)', 'var(--editor-text-gray)',
]);
const highlightColors = new Set([
  'var(--editor-highlight-red)', 'var(--editor-highlight-orange)', 'var(--editor-highlight-yellow)',
  'var(--editor-highlight-green)', 'var(--editor-highlight-cyan)', 'var(--editor-highlight-blue)',
  'var(--editor-highlight-purple)', 'var(--editor-highlight-pink)', 'var(--editor-highlight-gray)',
]);
const nodeTypes = new Set([
  'doc', 'paragraph', 'text', 'heading', 'bulletList', 'orderedList', 'listItem',
  'taskList', 'taskItem', 'blockquote', 'horizontalRule', 'codeBlock', 'hardBreak',
  'callout', 'collapsible', 'collapsibleSummary',
]);
const blockChildTypes = [
  'paragraph', 'heading', 'bulletList', 'orderedList', 'taskList', 'blockquote',
  'horizontalRule', 'codeBlock', 'callout', 'collapsible',
];
const childrenByNode = {
  doc: new Set(blockChildTypes),
  paragraph: new Set(['text', 'hardBreak']),
  heading: new Set(['text', 'hardBreak']),
  bulletList: new Set(['listItem']),
  orderedList: new Set(['listItem']),
  listItem: new Set(blockChildTypes),
  taskList: new Set(['taskItem']),
  taskItem: new Set(blockChildTypes),
  blockquote: new Set(blockChildTypes),
  codeBlock: new Set(['text']),
  callout: new Set(blockChildTypes),
  collapsible: new Set(['collapsibleSummary', ...blockChildTypes]),
  collapsibleSummary: new Set(['text', 'hardBreak']),
};
const markTypes = new Set(['bold', 'italic', 'underline', 'strike', 'textStyle', 'highlight', 'link']);

const isPlainObject = (value) => value !== null
  && typeof value === 'object'
  && !Array.isArray(value);
const hasOnlyKeys = (value, allowedKeys) => (
  isPlainObject(value) && Object.keys(value).every((key) => allowedKeys.includes(key))
);

const validHref = (href) => {
  if (typeof href !== 'string' || href.length > 2048) return false;
  if (/^(https?:|mailto:)/i.test(href)) {
    try {
      return ['http:', 'https:', 'mailto:'].includes(new URL(href).protocol);
    } catch {
      return false;
    }
  }
  return href.startsWith('/') || href.startsWith('#');
};

const validMark = (mark) => {
  if (!isPlainObject(mark) || !markTypes.has(mark.type)
    || !hasOnlyKeys(mark, ['type', 'attrs'])) return false;
  if (mark.type === 'textStyle') {
    return hasOnlyKeys(mark.attrs || {}, ['color']) && textColors.has(mark.attrs?.color);
  }
  if (mark.type === 'highlight') {
    return hasOnlyKeys(mark.attrs || {}, ['color']) && highlightColors.has(mark.attrs?.color);
  }
  if (mark.type === 'link') {
    return hasOnlyKeys(mark.attrs || {}, ['href', 'target', 'rel', 'class', 'title'])
      && validHref(mark.attrs?.href)
      && [undefined, null, '_blank', '_self'].includes(mark.attrs?.target)
      && [undefined, null, 'noopener noreferrer nofollow'].includes(mark.attrs?.rel)
      && [undefined, null].includes(mark.attrs?.class)
      && [undefined, null].includes(mark.attrs?.title);
  }
  return mark.attrs === undefined;
};

const validNode = (node, depth = 0, count = { value: 0 }) => {
  if (!isPlainObject(node) || depth > 16 || ++count.value > 1200
    || !nodeTypes.has(node.type)
    || !hasOnlyKeys(node, ['type', 'attrs', 'content', 'text', 'marks'])) return false;
  if (node.type === 'text') {
    if (typeof node.text !== 'string' || node.text.length > 20_000
      || node.content !== undefined || node.attrs !== undefined) return false;
  } else if (node.text !== undefined) {
    return false;
  }
  if (node.marks !== undefined
    && (!Array.isArray(node.marks) || !node.marks.every(validMark))) return false;
  if (node.marks !== undefined && !['text', 'hardBreak'].includes(node.type)) return false;
  if (node.type === 'heading') {
    if (!hasOnlyKeys(node.attrs || {}, ['level']) || ![1, 2, 3].includes(node.attrs?.level)) return false;
  } else if (node.type === 'orderedList') {
    if (node.attrs !== undefined
      && (!hasOnlyKeys(node.attrs, ['start'])
        || !Number.isInteger(node.attrs.start)
        || node.attrs.start < 1
        || node.attrs.start > 999)) return false;
  } else if (node.type === 'taskItem') {
    if (!hasOnlyKeys(node.attrs || {}, ['checked']) || typeof node.attrs?.checked !== 'boolean') return false;
  } else if (node.type === 'codeBlock') {
    if (node.attrs !== undefined
      && (!hasOnlyKeys(node.attrs, ['language'])
        || (node.attrs.language !== null
          && (typeof node.attrs.language !== 'string' || node.attrs.language.length > 32)))) return false;
  } else if (node.type === 'callout') {
    if (!hasOnlyKeys(node.attrs || {}, ['kind'])
      || !['note', 'tip', 'warning'].includes(node.attrs?.kind)) return false;
  } else if (node.type === 'collapsible') {
    if (!hasOnlyKeys(node.attrs || {}, ['open']) || typeof node.attrs?.open !== 'boolean') return false;
  } else if (node.attrs !== undefined) {
    return false;
  }
  if (node.type === 'doc' && !Array.isArray(node.content)) return false;
  if (node.type === 'callout' && (!Array.isArray(node.content) || node.content.length === 0)) return false;
  if (node.type === 'collapsible'
    && (!Array.isArray(node.content) || node.content[0]?.type !== 'collapsibleSummary')) return false;
  if (node.content !== undefined
    && (!Array.isArray(node.content)
      || !node.content.every((child) => childrenByNode[node.type]?.has(child?.type)
        && validNode(child, depth + 1, count)))) return false;
  if (['text', 'hardBreak', 'horizontalRule'].includes(node.type) && node.content !== undefined) return false;
  return true;
};

export const richDescriptionSchema = z.custom((value) => {
  if (value === null) return true;
  if (!validNode(value) || value.type !== 'doc') return false;
  try {
    return Buffer.byteLength(JSON.stringify(value), 'utf8') <= 32_768;
  } catch {
    return false;
  }
}, 'Description contains unsupported or invalid editor content');

const timeZoneSchema = z.string().trim().min(1).max(100).refine((value) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, 'Enter a valid time zone');

const timeInputSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use HH:mm format');

export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid calendar date');

const blocksSchema = z.array(z.object({
  title: z.string().trim().min(1).max(80),
  startTime: timeInputSchema,
  endTime: timeInputSchema,
  description: richDescriptionSchema.optional(),
})).min(1).max(24).refine((blocks) => {
  const ordered = [...blocks].sort((first, second) => first.startTime.localeCompare(second.startTime));
  return ordered.every((block, index) => (
    block.startTime < block.endTime
    && (index === 0 || ordered[index - 1].endTime <= block.startTime)
  ));
}, 'Time blocks must have a valid duration and cannot overlap');

export const createDayPlanTemplateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  blocks: blocksSchema,
});

export const updateDayPlanTemplateSchema = createDayPlanTemplateSchema;

export const createDayPlanSchema = z.object({
  dateKey: dateKeySchema,
  timeZone: timeZoneSchema,
  templateId: objectIdSchema,
});

export const assignDayPlanTaskSchema = z.object({
  taskId: objectIdSchema.nullable(),
});

export const updateBlockDescriptionSchema = z.object({
  description: richDescriptionSchema,
});
