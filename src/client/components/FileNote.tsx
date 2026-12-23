import { CommentBodyRenderer } from './CommentBodyRenderer';
import type { AppearanceSettings } from './SettingsModal';

interface FileNoteProps {
  note: string;
  syntaxTheme?: AppearanceSettings['syntaxTheme'];
}

/** Note about one file, shown above its diff. A blockquote marks a point to check. */
export function FileNote({ note, syntaxTheme }: FileNoteProps) {
  return (
    <section
      aria-label="File note"
      className="px-4 py-3 border-b border-github-border bg-github-bg-secondary [&_blockquote]:border-github-warning [&_blockquote]:text-github-warning"
    >
      <div className="max-w-3xl">
        <CommentBodyRenderer body={note} syntaxTheme={syntaxTheme} />
      </div>
    </section>
  );
}
