import test from 'node:test';
import assert from 'node:assert/strict';
import { getBlockDescriptionSummary, getChecklistProgressText } from './blockDescriptionUtils.js';

test('block description preview extracts its first line and nested checklist progress', () => {
  const description = {
    type: 'doc',
    content: [
      { type: 'heading', content: [{ type: 'text', text: 'Plan the launch' }] },
      {
        type: 'taskList',
        content: [
          { type: 'taskItem', attrs: { checked: true }, content: [{ type: 'paragraph' }] },
          {
            type: 'taskItem',
            attrs: { checked: false },
            content: [{
              type: 'paragraph',
              content: [{ type: 'text', text: 'Review copy' }],
            }, {
              type: 'taskList',
              content: [{ type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph' }] }],
            }],
          },
        ],
      },
    ],
  };

  assert.deepEqual(getBlockDescriptionSummary(description), {
    firstLine: 'Plan the launch',
    checked: 1,
    total: 3,
  });
  assert.equal(getChecklistProgressText(description), '1/3');
  assert.deepEqual(getBlockDescriptionSummary(null), { firstLine: '', checked: 0, total: 0 });
});
