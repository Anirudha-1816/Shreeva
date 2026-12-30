const LINE_NODES = ['paragraph', 'heading', 'collapsibleSummary', 'codeBlock'];

// Formatting splits a line into several text nodes, so join them all.
const textOf = (node) => {
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  return (node.content || []).map(textOf).join('');
};

export function getBlockDescriptionSummary(description) {
  if (!description?.content?.length) return { firstLine: '', checked: 0, total: 0 };

  let firstLine = '';
  let checked = 0;
  let total = 0;
  const visit = (node) => {
    if (!firstLine && LINE_NODES.includes(node?.type)) {
      firstLine = textOf(node).trim().split('\n')[0];
    }
    if (node?.type === 'taskItem') {
      total += 1;
      if (node.attrs?.checked) checked += 1;
    }
    node?.content?.forEach(visit);
  };
  description.content.forEach(visit);
  return { firstLine, checked, total };
}

export function getChecklistProgressText(description) {
  const { checked, total } = getBlockDescriptionSummary(description);
  return total ? `${checked}/${total}` : '';
}