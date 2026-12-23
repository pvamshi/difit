import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseFileNotes, watchFileNotes } from './file-notes.js';

describe('parseFileNotes', () => {
  it('returns one note per file heading and ignores the text before the first', () => {
    const notes = parseFileNotes(
      [
        '# PR 1',
        'Intro',
        '',
        '## src/a.js',
        '',
        'First note.',
        '',
        '### Detail',
        '- point',
        '',
        '## `src/with space.js`',
        'Second note.',
      ].join('\n'),
    );

    expect(notes).toEqual({
      'src/a.js': 'First note.\n\n### Detail\n- point',
      'src/with space.js': 'Second note.',
    });
  });

  it('keeps a heading inside a code block as part of the note', () => {
    const notes = parseFileNotes('## a.md\n```md\n## b.md\n```\nafter\n## c.md\nnote');

    expect(notes).toEqual({ 'a.md': '```md\n## b.md\n```\nafter', 'c.md': 'note' });
  });

  it('leaves out a file without text and reads Windows line endings', () => {
    expect(parseFileNotes('## a.js\r\n\r\n## b.js\r\nnote\r\n')).toEqual({ 'b.js': 'note' });
  });
});

describe('watchFileNotes', () => {
  let folder: string;

  beforeEach(async () => {
    folder = await fs.mkdtemp(join(tmpdir(), 'difit-notes-'));
  });

  afterEach(async () => {
    await fs.rm(folder, { recursive: true, force: true });
  });

  it('reports a save that replaces the file, and no change to another file', async () => {
    const notesPath = join(folder, 'notes.md');
    await fs.writeFile(notesPath, '## a.js\nold');
    // macOS can deliver the event of the write above to a watcher started right after it.
    await new Promise((resolve) => setTimeout(resolve, 200));
    const onChange = vi.fn();
    const watcher = watchFileNotes(notesPath, 20, onChange);

    try {
      await fs.writeFile(join(folder, 'other.md'), 'x');
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(onChange).not.toHaveBeenCalled();

      await fs.writeFile(join(folder, 'notes.md.tmp'), '## a.js\nnew');
      await fs.rename(join(folder, 'notes.md.tmp'), notesPath);
      await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 3000 });
    } finally {
      watcher.close();
    }
  });
});
