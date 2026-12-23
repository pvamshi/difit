import { watch, type FSWatcher } from 'fs';
import { readFile } from 'fs/promises';
import { basename, dirname } from 'path';

const FILE_HEADING = /^## +(?:`([^`]+)`|(.+?)) *$/;
const CODE_FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * Split a Markdown notes file into one note per changed file. Every `## <path>`
 * heading starts the note of that file; text before the first one is ignored.
 */
export function parseFileNotes(markdown: string): Record<string, string> {
  const linesByPath = new Map<string, string[]>();
  let currentLines: string[] | undefined;
  let openFence: string | undefined;

  for (const line of markdown.split(/\r?\n/)) {
    const fence = CODE_FENCE.exec(line)?.[1];
    if (openFence) {
      if (fence?.startsWith(openFence) && line.trim() === fence) {
        openFence = undefined;
      }
    } else if (fence) {
      openFence = fence;
    } else {
      const heading = FILE_HEADING.exec(line);
      const path = heading?.[1] ?? heading?.[2];
      if (path) {
        currentLines = linesByPath.get(path) ?? [];
        linesByPath.set(path, currentLines);
        continue;
      }
    }
    currentLines?.push(line);
  }

  return Object.fromEntries(
    [...linesByPath]
      .map(([path, lines]) => [path, lines.join('\n').trim()] as const)
      .filter(([, note]) => note.length > 0),
  );
}

export async function readFileNotes(notesPath: string): Promise<Record<string, string>> {
  return parseFileNotes(await readFile(notesPath, 'utf8'));
}

/**
 * Call `onChange` once per burst of writes to the notes file. The folder is
 * watched because editors replace a file on save, which ends a watch on the
 * file itself.
 */
export function watchFileNotes(
  notesPath: string,
  debounceMs: number,
  onChange: () => void,
): FSWatcher {
  const fileName = basename(notesPath);
  let timer: NodeJS.Timeout | undefined;

  const watcher = watch(dirname(notesPath), (_event, changedName) => {
    if (changedName !== fileName) {
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(onChange, debounceMs);
  });
  watcher.on('close', () => clearTimeout(timer));
  watcher.on('error', (error) => {
    console.warn('⚠️  Notes file watcher failed:', error);
  });
  return watcher;
}
