import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { BubbleMenu as BubbleMenuExtension } from '@tiptap/extension-bubble-menu';
import { Extension, mergeAttributes, Node } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import StarterKit from '@tiptap/starter-kit';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import { TextStyle } from '@tiptap/extension-text-style';
import { useDialogFocus } from '../../Components/useDialogFocus';

const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph' }] };
const SAFE_URI = /^(https?:\/\/|mailto:|\/|#)/i;
const COLORS = [
  ['red', 'Red'], ['orange', 'Orange'], ['yellow', 'Yellow'], ['green', 'Green'], ['cyan', 'Cyan'],
  ['blue', 'Blue'], ['purple', 'Purple'], ['pink', 'Pink'], ['gray', 'Gray'],
];
const textColor = (name) => `var(--editor-text-${name})`;
const highlightColor = (name) => `var(--editor-highlight-${name})`;

/* ---------- Schema and extensions (document format unchanged) ---------- */

const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return { kind: { default: 'note' } };
  },
  parseHTML() {
    return [{ tag: 'aside[data-callout]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['aside', mergeAttributes(HTMLAttributes, { 'data-callout': 'note' }), ['div', 0]];
  },
});

const CollapsibleSummary = Node.create({
  name: 'collapsibleSummary',
  content: 'inline*',
  group: 'block',
  defining: true,
  parseHTML() {
    return [{ tag: 'summary' }];
  },
  renderHTML() {
    return ['summary', 0];
  },
});

const Collapsible = Node.create({
  name: 'collapsible',
  group: 'block',
  content: 'collapsibleSummary block*',
  defining: true,
  addAttributes() {
    return { open: { default: true } };
  },
  parseHTML() {
    return [{ tag: 'details' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['details', mergeAttributes(HTMLAttributes), 0];
  },
});

const extensions = [
  StarterKit.configure({ link: false }),
  TextStyle,
  Color.configure({ types: ['textStyle'] }),
  Highlight.configure({ multicolor: true }),
  Link.configure({
    openOnClick: false,
    defaultProtocol: 'https',
    protocols: ['http', 'https', 'mailto'],
    isAllowedUri: (uri) => SAFE_URI.test(uri),
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Callout,
  CollapsibleSummary,
  Collapsible,
  Placeholder.configure({ placeholder: 'Write what you want to focus on…' }),
  BubbleMenuExtension,
  Extension.create({
    name: 'taskListMarkdownShortcut',
    addKeyboardShortcuts() {
      return {
        Space: () => {
          const { $from, empty } = this.editor.state.selection;
          if (!empty || $from.parent.type.name !== 'paragraph') return false;
          const typed = $from.parent.textBetween(0, $from.parentOffset, '\n', '\0');
          if (typed !== '[ ]') return false;
          return this.editor.chain()
            .focus()
            .deleteRange({ from: $from.start(), to: $from.pos })
            .toggleTaskList()
            .run();
        },
      };
    },
  }),
];

/* ---------- Templates and block commands ---------- */

const text = (value) => [{ type: 'text', text: value }];
const h2 = (value) => ({ type: 'heading', attrs: { level: 2 }, content: text(value) });
const p = (value) => ({ type: 'paragraph', content: text(value) });
const tasks = (...items) => ({
  type: 'taskList',
  content: items.map((item) => ({ type: 'taskItem', attrs: { checked: false }, content: [p(item)] })),
});

const PRESETS = {
  'Deep work': [h2('Deep work'), p('Outcome: '), tasks('Choose one clear outcome', 'Remove distractions')],
  'Morning routine': [h2('Morning routine'), tasks('Drink water', 'Review today’s priorities')],
  Workout: [h2('Workout'), p('Training focus: '), tasks('Warm up', 'Cool down')],
  'Meeting notes': [h2('Meeting notes'), p('People: '), p('Decisions: '), p('Next steps: ')],
};

const block = (id, label, apply) => ({ id, label, run: (editor) => apply(editor.chain().focus()).run() });
const BLOCKS = [
  block('h1', 'Heading 1', (c) => c.setHeading({ level: 1 })),
  block('h2', 'Heading 2', (c) => c.setHeading({ level: 2 })),
  block('h3', 'Heading 3', (c) => c.setHeading({ level: 3 })),
  block('bulletList', 'Bullet list', (c) => c.toggleBulletList()),
  block('orderedList', 'Numbered list', (c) => c.toggleOrderedList()),
  block('taskList', 'Checklist', (c) => c.toggleTaskList()),
  block('blockquote', 'Quote', (c) => c.toggleBlockquote()),
  block('codeBlock', 'Code block', (c) => c.toggleCodeBlock()),
  block('divider', 'Divider', (c) => c.setHorizontalRule()),
  block('callout', 'Callout', (c) => c.insertContent({
    type: 'callout', attrs: { kind: 'note' }, content: [{ type: 'paragraph' }],
  })),
  block('collapsible', 'Collapsible section', (c) => c.insertContent({
    type: 'collapsible',
    attrs: { open: true },
    content: [{ type: 'collapsibleSummary', content: text('Toggle details') }, { type: 'paragraph' }],
  })),
];
const LIST_BLOCKS = BLOCKS.slice(3, 8);
const INSERT_BLOCKS = BLOCKS.slice(8);
const TEXT_STYLES = [
  [0, 'Body text', 'text-sm'],
  [1, 'Heading 1', 'text-2xl font-bold tracking-tight'],
  [2, 'Heading 2', 'text-lg font-semibold'],
  [3, 'Heading 3', 'text-base font-semibold'],
];
const MARKS = [
  ['bold', 'Bold', 'toggleBold', <strong key="b">B</strong>],
  ['italic', 'Italic', 'toggleItalic', <em key="i">I</em>],
  ['underline', 'Underline', 'toggleUnderline', <u key="u">U</u>],
  ['strike', 'Strikethrough', 'toggleStrike', <s key="s">S</s>],
];

const matchBlocks = (query) => BLOCKS.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase()));

// A slash only opens the menu at the start of a line or after a space, never in code or URLs.
const findSlash = (editor) => {
  const { $from, empty } = editor.state.selection;
  if (!empty || $from.parent.type.spec.code) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, '\n', ' ');
  const match = before.match(/(?:^|\s)\/([\w -]*)$/);
  return match ? { query: match[1], from: $from.pos - match[1].length - 1 } : null;
};

const BUBBLE_OPTIONS = { placement: 'top', strategy: 'fixed' };
// Touch devices have their own selection menu, so the floating bar is for mouse users only.
const showBubble = ({ editor, from, to }) => editor.isFocused
  && !editor.isActive('codeBlock')
  && editor.state.doc.textBetween(from, to).length > 0
  && window.matchMedia('(pointer: fine)').matches;

/* ---------- Drafts ---------- */

const readDraft = (storageKey) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey));
    return parsed?.type === 'doc' && Array.isArray(parsed.content) ? parsed : null;
  } catch {
    return null;
  }
};

// Only remove the draft if it is exactly what was saved (never a newer one).
const removeDraft = (storageKey, saved) => {
  try {
    if (window.localStorage.getItem(storageKey) === JSON.stringify(saved)) {
      window.localStorage.removeItem(storageKey);
    }
  } catch { /* storage is blocked: nothing to clean up */ }
};

const signature = (content) => {
  const isEmpty = content?.type === 'doc'
    && (content.content || []).every((node) => (
      node.type === 'paragraph' && (!node.content || node.content.length === 0)
    ));
  return isEmpty ? '' : JSON.stringify(content);
};

// Follows the area left visible by the on-screen keyboard.
function useVisualViewport() {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const update = () => setBox(viewport.scale > 1.01 ? null : { // leave pinch-zoom alone
      top: viewport.offsetTop,
      height: viewport.height,
      keyboard: window.innerHeight - viewport.height > 150,
    });
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
  return box;
}

/* ---------- Styles (existing theme tokens only) ---------- */

const CONTENT_CSS = `
.bde{color:var(--color-text);caret-color:var(--color-accent);font-size:1rem;line-height:1.65;overflow-wrap:anywhere}
.bde p{margin:.35rem 0}
.bde h1,.bde h2,.bde h3{line-height:1.25;margin:1.25rem 0 .4rem;letter-spacing:-.015em}
.bde h1{font-size:1.625rem;font-weight:700}
.bde h2{font-size:1.3rem;font-weight:650}
.bde h3{font-size:1.08rem;font-weight:600}
.bde>:first-child{margin-top:0}
.bde ul{list-style:disc;padding-left:1.4rem}
.bde ol{list-style:decimal;padding-left:1.4rem}
.bde ul[data-type=taskList]{list-style:none;padding-left:0}
.bde ul[data-type=taskList] li{display:flex;align-items:flex-start}
.bde ul[data-type=taskList] li>label{display:grid;place-items:center;flex:none;width:2.75rem;height:2.75rem;margin-left:-.75rem}
.bde ul[data-type=taskList] li>div{flex:1;min-width:0;padding-top:.55rem}
.bde ul[data-type=taskList] li>div>p{margin:0}
.bde ul[data-type=taskList] input{width:1.15rem;height:1.15rem;accent-color:var(--color-accent)}
.bde li[data-checked=true]>div>p{color:var(--color-muted);text-decoration:line-through}
.bde blockquote{border-left:2px solid var(--color-line);padding-left:.9rem;color:var(--color-muted)}
.bde pre{background:var(--color-hover);border-radius:.75rem;padding:.75rem 1rem;font-size:.875rem;overflow-x:auto}
.bde aside[data-callout]{background:var(--color-hover);border-left:3px solid var(--color-accent);border-radius:.5rem;padding:.35rem .9rem;margin:.75rem 0}
.bde details{border:1px solid var(--color-line);border-radius:.75rem;padding:.25rem .9rem;margin:.75rem 0}
.bde summary{font-weight:600;padding:.5rem 0}
.bde hr{border:0;border-top:1px solid var(--color-line);margin:1.25rem 0}
.bde a{color:var(--color-accent);text-decoration:underline;text-underline-offset:2px}
.bde p.is-editor-empty:first-child::before{content:attr(data-placeholder);color:var(--color-muted);float:left;height:0;pointer-events:none}
`;

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]';
const keepFocus = (event) => event.preventDefault(); // keeps the keyboard and selection in place

const ICONS = {
  plus: 'M12 5v14M5 12h14',
  checklist: 'M4 7l2 2 3-3M4 17l2 2 3-3M13 7h7M13 17h7',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7L12 17',
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  redo: 'M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  expand: 'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5',
  shrink: 'M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5',
};

function Icon({ name }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

function Tool({ label, caption, active, expanded, disabled, onClick, className = '', children }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      aria-expanded={expanded}
      disabled={disabled}
      className={`flex h-12 min-w-11 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] px-1 text-[var(--color-text)] hover:bg-[var(--color-hover)] disabled:opacity-35 ${FOCUS} ${active || expanded ? 'bg-[var(--color-active)]' : ''} ${className}`}
      onMouseDown={keepFocus}
      onClick={onClick}
    >
      {children}
      {caption && <span className="text-[10px] leading-3 text-[var(--color-muted)]">{caption}</span>}
    </button>
  );
}

function Choice({ active, onClick, className = '', children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onMouseDown={keepFocus}
      onClick={onClick}
      className={`min-h-11 rounded-[var(--radius-control)] px-3 text-left text-[var(--color-text)] hover:bg-[var(--color-hover)] ${FOCUS} ${active ? 'bg-[var(--color-active)]' : ''} ${className}`}
    >
      {children}
    </button>
  );
}

function Group({ title, className, children }) {
  return (
    <div role="group" aria-label={title} className="mb-3 last:mb-0">
      <p className="mb-1 px-1 text-xs font-medium text-[var(--color-muted)]">{title}</p>
      <div className={className}>{children}</div>
    </div>
  );
}

function Swatches({ kind, title, noneLabel, value, toValue, onPick }) {
  const isText = kind === 'text';
  return (
    <Group title={title} className="grid grid-cols-5 sm:grid-cols-10">
      {[[null, noneLabel], ...COLORS].map(([name, label]) => {
        const color = name ? toValue(name) : null;
        const selected = value === color;
        return (
          <button
            key={label}
            type="button"
            aria-label={`${label} ${kind}`}
            title={label}
            aria-pressed={selected}
            onMouseDown={keepFocus}
            onClick={() => onPick(color)}
            className={`grid h-12 place-items-center rounded-[var(--radius-control)] ${FOCUS}`}
          >
            <span
              className={`grid h-8 w-8 place-items-center rounded-full border border-[var(--color-line)] text-sm font-semibold text-[var(--color-muted)] ${selected ? 'outline outline-2 outline-offset-2 outline-[var(--color-accent)]' : ''}`}
              style={isText ? { color: color || 'var(--color-text)' } : { backgroundColor: color || 'transparent' }}
            >
              {isText ? 'A' : !name && '⊘'}
            </span>
          </button>
        );
      })}
    </Group>
  );
}

export function BlockDescriptionEditor({
  title,
  initialDescription,
  storageKey,
  onAutosave,
  onContentChange,
  onClose,
}) {
  const [draft] = useState(() => readDraft(storageKey));
  const [startContent] = useState(() => draft || initialDescription || EMPTY_DOC);
  const [startSignature] = useState(() => signature(startContent));
  const latestContent = useRef(startContent);
  const latestSignature = useRef(startSignature);
  // A draft that still exists was never confirmed by the server, so sync it.
  const savedSignature = useRef(draft ? null : startSignature);
  const [revision, setRevision] = useState(draft ? 1 : 0);

  const [focusMode, setFocusMode] = useState(false);
  const [status, setStatus] = useState('Saved');
  const [panel, setPanel] = useState(null); // 'insert' | 'style' | 'color' | 'link'
  const [slash, setSlash] = useState(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [linkValue, setLinkValue] = useState('');
  const [linkError, setLinkError] = useState(false);
  const [closePending, setClosePending] = useState(false);

  const onAutosaveRef = useRef(onAutosave);
  const onContentChangeRef = useRef(onContentChange);
  const onCloseRef = useRef(onClose);
  const draftOk = useRef(true);
  const savingRef = useRef(null);
  const closeAttempted = useRef(false);
  const closed = useRef(false);
  const slashRef = useRef(slash);
  const slashIndexRef = useRef(slashIndex);
  const runSlashRef = useRef(null);
  const viewport = useVisualViewport();

  useEffect(() => {
    onAutosaveRef.current = onAutosave;
    onContentChangeRef.current = onContentChange;
    onCloseRef.current = onClose;
  }, [onAutosave, onContentChange, onClose]);
  useEffect(() => {
    slashRef.current = slash;
    slashIndexRef.current = slashIndex;
  }, [slash, slashIndex]);

  const localStatus = () => (draftOk.current ? 'Saved on this device' : 'Draft not stored on this device');
  const offlineStatus = () => (draftOk.current
    ? 'Saved on this device · will retry when online'
    : 'Offline · draft not stored on this device');

  // Resolves true when it is safe to close the editor.
  const saveLatest = useCallback(() => {
    if (savingRef.current) return savingRef.current;
    if (!onAutosaveRef.current) {
      savedSignature.current = latestSignature.current;
      setStatus(navigator.onLine ? localStatus() : `${localStatus()} · offline`);
      return Promise.resolve(draftOk.current);
    }
    if (latestSignature.current === savedSignature.current) {
      setStatus('Saved');
      return Promise.resolve(true);
    }
    if (!navigator.onLine) {
      setStatus(offlineStatus());
      return Promise.resolve(draftOk.current);
    }
    setStatus('Saving…');
    // Starting in a microtask means a synchronous throw cannot leave savingRef stuck.
    savingRef.current = Promise.resolve()
      .then(async () => {
        while (latestSignature.current !== savedSignature.current) {
          const content = latestContent.current;
          const current = latestSignature.current;
          await onAutosaveRef.current?.(current ? content : null);
          savedSignature.current = current;
          removeDraft(storageKey, content);
        }
        setStatus('Saved');
        return true;
      })
      .catch(() => {
        setStatus('Failed to save · retry');
        return false;
      })
      .finally(() => {
        savingRef.current = null;
      });
    return savingRef.current;
  }, [storageKey]);

  const finishClose = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    onCloseRef.current?.();
  }, []);

  // A failed save keeps the editor open. Closing a second time closes anyway.
  const closeEditor = useCallback(async () => {
    if (closeAttempted.current) {
      finishClose();
      return;
    }
    closeAttempted.current = true;
    setClosePending(true);
    if (await saveLatest()) finishClose();
  }, [saveLatest, finishClose]);
  const dialogRef = useDialogFocus(true, closeEditor);

  useEffect(() => {
    if (!revision) return undefined;
    setStatus(localStatus());
    const timer = window.setTimeout(() => void saveLatest(), 700);
    return () => window.clearTimeout(timer);
  }, [revision, saveLatest]);

  useEffect(() => {
    const retry = () => {
      if (latestSignature.current !== savedSignature.current) void saveLatest();
      else setStatus('Saved');
    };
    const offline = () => setStatus(offlineStatus());
    const flush = () => {
      if (document.visibilityState === 'hidden') void saveLatest(); // app sent to background
    };
    window.addEventListener('online', retry);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [saveLatest]);

  const editor = useEditor({
    extensions,
    content: startContent,
    editorProps: {
      attributes: {
        class: 'day-description-editor bde min-h-[40dvh] outline-none',
        'aria-label': `${title} description`,
      },
      // Plain-text paste that keeps line breaks as paragraphs.
      handlePaste(view, event) {
        const pasted = event.clipboardData?.getData('text/plain');
        if (!pasted) return false; // an empty string used to delete the selection
        const clean = pasted.replace(/\r\n?/g, '\n');
        const { state } = view;
        let transaction;
        if (!clean.includes('\n') || state.selection.$from.parent.type.spec.code) {
          transaction = state.tr.insertText(clean);
        } else {
          const lines = clean.split('\n').map((line) => (
            state.schema.nodes.paragraph.create(null, line ? state.schema.text(line) : null)
          ));
          transaction = state.tr.replaceSelection(new Slice(Fragment.from(lines), 1, 1));
        }
        view.dispatch(transaction.scrollIntoView());
        return true;
      },
      handleKeyDown(_view, event) {
        const open = slashRef.current;
        const matches = open ? matchBlocks(open.query) : [];
        if (!matches.length) return false;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const step = event.key === 'ArrowDown' ? 1 : -1;
          setSlashIndex((current) => (current + step + matches.length) % matches.length);
          return true;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          runSlashRef.current?.(matches[slashIndexRef.current % matches.length]);
          return true;
        }
        return false;
      },
    },
    onUpdate({ editor: current }) {
      const content = current.getJSON();
      latestContent.current = content;
      latestSignature.current = signature(content);
      onContentChangeRef.current?.(content);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(content));
        draftOk.current = true;
      } catch {
        draftOk.current = false;
      }
      closeAttempted.current = false;
      setClosePending(false);
      setRevision((value) => value + 1);
      const next = findSlash(current);
      setSlash(next);
      setSlashIndex(0);
      if (next) setPanel(null);
    },
    onSelectionUpdate({ editor: current }) {
      // Moving the cursor away closes the menu, so it can never delete the text in between.
      setSlash((open) => {
        if (!open) return open;
        const next = findSlash(current);
        return next?.from === open.from ? next : null;
      });
    },
  }, []);

  // Tiptap 3 does not re-render on selection changes, so subscribe to toolbar state.
  const ui = useEditorState({
    editor,
    selector: ({ editor: e }) => e && ({
      level: [1, 2, 3].find((level) => e.isActive('heading', { level })) || 0,
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      taskList: e.isActive('taskList'),
      blockquote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'),
      link: e.isActive('link'),
      color: e.getAttributes('textStyle').color || null,
      highlight: e.getAttributes('highlight').color || null,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const matches = slash ? matchBlocks(slash.query) : [];
  const activePanel = matches.length ? 'slash' : panel;

  runSlashRef.current = (command) => {
    const open = slashRef.current;
    if (!editor || !open) return;
    editor.chain().focus().deleteRange({ from: open.from, to: editor.state.selection.from }).run();
    command.run(editor);
    setSlash(null);
  };

  const togglePanel = (name) => {
    setSlash(null);
    setPanel((current) => (current === name ? null : name));
  };

  const openLink = () => {
    setLinkValue(editor.getAttributes('link').href || '');
    setLinkError(false);
    togglePanel('link');
  };

  const applyLink = () => {
    let href = linkValue.trim();
    if (/^[^\s/:@]+@[^\s/@]+\.[^\s/@]+$/.test(href)) href = `mailto:${href}`;
    else if (/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]\S*)?$/.test(href)) href = `https://${href}`;
    if (!SAFE_URI.test(href)) {
      setLinkError(true);
      return;
    }
    const chain = editor.chain().focus();
    if (editor.state.selection.empty && !editor.isActive('link')) {
      chain.insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).unsetMark('link').run();
    } else {
      chain.extendMarkRange('link').setLink({ href }).run();
    }
    setPanel(null);
  };

  const removeLink = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setPanel(null);
  };

  const insertPreset = (name) => {
    const { doc } = editor.state;
    const last = doc.lastChild;
    const end = doc.content.size;
    const replaceBlank = last.type.name === 'paragraph' && !last.content.size;
    editor.chain()
      .insertContentAt(replaceBlank ? { from: end - last.nodeSize, to: end } : end, [...PRESETS[name], { type: 'paragraph' }])
      .focus('end')
      .run();
    setPanel(null);
  };

  useEffect(() => {
    if (!editor || editor.isDestroyed || !editor.view) return;
    editor.commands.focus('end');
  }, [editor]);

  // Keep the caret visible when the keyboard or a panel takes space.
  useEffect(() => {
    if (editor && !editor.isDestroyed && editor.isFocused) editor.commands.scrollIntoView();
  }, [editor, viewport?.height, activePanel]);

  // Escape closes an open menu before it can close the whole dialog.
  const menuOpen = Boolean(activePanel);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setPanel(null);
      setSlash(null);
      editor?.commands.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [menuOpen, editor]);

  if (!editor || !ui) return null;

  const failed = status.startsWith('Failed');
  const markButtons = (className) => MARKS.map(([id, label, command, glyph]) => (
    <Tool key={id} label={label} active={ui[id]} className={className} onClick={() => editor.chain().focus()[command]().run()}>{glyph}</Tool>
  ));

  return (
    <div
      className={`fixed inset-x-0 top-0 z-[140] flex h-[100dvh] items-center justify-center ${focusMode ? 'bg-[var(--color-ink)]' : 'bg-black/60 sm:p-5'}`}
      style={viewport ? { top: viewport.top, height: viewport.height } : undefined}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) void closeEditor();
      }}
    >
      <style>{CONTENT_CSS}</style>
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="block-description-title"
        tabIndex={-1}
        className={`flex h-full w-full flex-col overflow-hidden bg-[var(--color-surface)] ${focusMode ? '' : 'border-[var(--color-line)] shadow-2xl sm:max-h-[780px] sm:max-w-3xl sm:rounded-2xl sm:border'}`}
      >
        <header className="flex shrink-0 items-center gap-1 border-b border-[var(--color-line)] pb-2 pl-4 pr-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <div className="min-w-0 flex-1">
            <h2 id="block-description-title" className="truncate text-base font-semibold text-[var(--color-text)]">{title}</h2>
            <p className="text-xs text-[var(--color-muted)]" role="status" aria-live="polite">{status}</p>
          </div>
          <Tool
            label={focusMode ? 'Exit focus mode' : 'Focus mode'}
            active={focusMode}
            onClick={() => { setPanel(null); setFocusMode((value) => !value); }}
          >
            <Icon name={focusMode ? 'shrink' : 'expand'} />
          </Tool>
          <Tool label="Close editor" className="px-3 text-sm font-semibold !text-[var(--color-accent)]" onClick={() => void closeEditor()}>
            {closePending ? (failed || !draftOk.current ? 'Close anyway' : 'Closing…') : 'Done'}
          </Tool>
        </header>

        {failed && (
          <div role="alert" className="flex shrink-0 items-center gap-3 border-b border-[var(--color-line)] bg-[var(--color-hover)] px-4 text-sm text-[var(--color-text)]">
            <span className="min-w-0 flex-1 py-2">
              {draftOk.current ? 'Not synced. Your draft is kept on this device.' : 'Not saved. Copy your text before closing.'}
            </span>
            <button type="button" className={`min-h-11 px-2 font-semibold text-[var(--color-accent)] ${FOCUS}`} onClick={() => void saveLatest()}>Retry</button>
          </div>
        )}

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 sm:px-8 ${focusMode ? 'pb-[max(1rem,env(safe-area-inset-bottom))]' : 'pb-4'}`}>
          <BubbleMenu editor={editor} options={BUBBLE_OPTIONS} shouldShow={showBubble}>
            <div className="z-[150] flex items-center rounded-xl border border-[var(--color-line)] bg-[var(--color-popover)] p-1 shadow-lg">
              {markButtons('')}
              <Tool label="Link" active={ui.link} onClick={openLink}><Icon name="link" /></Tool>
            </div>
          </BubbleMenu>
          <div className="mx-auto max-w-2xl" onClick={() => setPanel(null)}>
            <EditorContent editor={editor} />
          </div>
        </div>

        {activePanel && (
          <div className="max-h-[45%] shrink-0 overflow-y-auto overscroll-contain border-t border-[var(--color-line)] bg-[var(--color-popover)] p-3">
            <div className="mx-auto max-w-2xl">
              {activePanel === 'slash' && (
                <div role="listbox" aria-label="Insert a block" className="grid">
                  {matches.map((command, index) => {
                    const selected = index === slashIndex % matches.length;
                    return (
                      <button
                        key={command.id}
                        ref={selected ? (node) => node?.scrollIntoView({ block: 'nearest' }) : undefined}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={`min-h-11 rounded-[var(--radius-control)] px-3 text-left text-sm text-[var(--color-text)] hover:bg-[var(--color-hover)] ${selected ? 'bg-[var(--color-active)]' : ''}`}
                        onMouseDown={keepFocus}
                        onClick={() => runSlashRef.current(command)}
                      >
                        {command.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {activePanel === 'style' && (
                <>
                  <Group title="Text style" className="grid grid-cols-2 gap-1">
                    {TEXT_STYLES.map(([level, label, preview]) => (
                      <Choice
                        key={level}
                        active={ui.level === level}
                        className={preview}
                        onClick={() => (level
                          ? editor.chain().focus().setHeading({ level }).run()
                          : editor.chain().focus().setParagraph().run())}
                      >
                        {label}
                      </Choice>
                    ))}
                  </Group>
                  <Group title="Emphasis" className="grid grid-cols-4 gap-1">{markButtons('')}</Group>
                  <Group title="Lists and blocks" className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                    {LIST_BLOCKS.map((item) => (
                      <Choice key={item.id} active={ui[item.id]} className="text-sm" onClick={() => item.run(editor)}>{item.label}</Choice>
                    ))}
                  </Group>
                </>
              )}

              {activePanel === 'color' && (
                <>
                  <Swatches
                    kind="text"
                    title="Text color"
                    noneLabel="Default"
                    value={ui.color}
                    toValue={textColor}
                    onPick={(color) => (color
                      ? editor.chain().focus().setColor(color).run()
                      : editor.chain().focus().unsetColor().run())}
                  />
                  <Swatches
                    kind="highlight"
                    title="Highlight"
                    noneLabel="No"
                    value={ui.highlight}
                    toValue={highlightColor}
                    onPick={(color) => (color
                      ? editor.chain().focus().setHighlight({ color }).run()
                      : editor.chain().focus().unsetHighlight().run())}
                  />
                </>
              )}

              {activePanel === 'insert' && (
                <>
                  <Group title="Blocks" className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                    {INSERT_BLOCKS.map((item) => (
                      <Choice key={item.id} className="text-sm" onClick={() => { item.run(editor); setPanel(null); }}>{item.label}</Choice>
                    ))}
                  </Group>
                  <Group title="Templates (added to the end)" className="grid grid-cols-2 gap-1">
                    {Object.keys(PRESETS).map((name) => (
                      <Choice key={name} className="border border-[var(--color-line)] text-sm" onClick={() => insertPreset(name)}>{name}</Choice>
                    ))}
                  </Group>
                </>
              )}

              {activePanel === 'link' && (
                <div>
                  <div className="flex gap-2">
                    <input
                      autoFocus
                      type="url"
                      inputMode="url"
                      enterKeyHint="done"
                      autoCapitalize="none"
                      aria-label="Link address"
                      aria-invalid={linkError}
                      placeholder="example.com or name@email.com"
                      value={linkValue}
                      onChange={(event) => { setLinkValue(event.target.value); setLinkError(false); }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') { event.preventDefault(); applyLink(); }
                      }}
                      className={`min-h-11 min-w-0 flex-1 rounded-[var(--radius-control)] border border-[var(--color-line)] bg-[var(--color-surface)] px-3 text-base text-[var(--color-text)] ${FOCUS}`}
                    />
                    <Choice className="text-sm font-semibold" onClick={applyLink}>Apply</Choice>
                  </div>
                  {linkError && <p role="alert" className="mt-2 text-xs text-[var(--color-text)]">Enter a web address or email address.</p>}
                  {ui.link && <Choice className="mt-1 text-sm underline" onClick={removeLink}>Remove link</Choice>}
                </div>
              )}
            </div>
          </div>
        )}

        {!focusMode && (
          <div
            role="group"
            aria-label="Formatting"
            className="flex shrink-0 justify-center border-t border-[var(--color-line)] px-1 pt-1 sm:gap-2"
            style={{ paddingBottom: viewport?.keyboard ? '0.25rem' : 'max(0.25rem, env(safe-area-inset-bottom))' }}
          >
            {[
              { label: 'Insert block or template', caption: 'Insert', expanded: panel === 'insert', onClick: () => togglePanel('insert'), icon: <Icon name="plus" /> },
              { label: 'Text style', caption: 'Style', expanded: panel === 'style', onClick: () => togglePanel('style'), icon: <span className="text-base font-semibold leading-5">Aa</span> },
              {
                label: 'Text color and highlight',
                caption: 'Color',
                expanded: panel === 'color',
                onClick: () => togglePanel('color'),
                icon: (
                  <span className="rounded px-1 text-base font-semibold leading-5" style={{ backgroundColor: ui.highlight || undefined }}>
                    <span className="block border-b-2" style={{ color: ui.color || undefined, borderColor: ui.color || 'currentColor' }}>A</span>
                  </span>
                ),
              },
              { label: 'Checklist', caption: 'Tasks', active: ui.taskList, onClick: () => editor.chain().focus().toggleTaskList().run(), icon: <Icon name="checklist" /> },
              { label: 'Add or edit link', caption: 'Link', expanded: panel === 'link', onClick: openLink, icon: <Icon name="link" /> },
              { label: 'Undo', caption: 'Undo', disabled: !ui.canUndo, onClick: () => editor.chain().focus().undo().run(), icon: <Icon name="undo" /> },
              { label: 'Redo', caption: 'Redo', disabled: !ui.canRedo, onClick: () => editor.chain().focus().redo().run(), icon: <Icon name="redo" /> },
            ].map(({ icon, ...tool }) => (
              <Tool key={tool.caption} {...tool} className="flex-1 sm:w-16 sm:flex-none">{icon}</Tool>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}