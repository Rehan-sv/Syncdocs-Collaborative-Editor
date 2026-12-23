const STEPS = [
  { title: 'Make a file', text: 'Pick a type above. It opens straight away, ready to edit.' },
  { title: 'Share the link', text: 'Anyone with the link can open the file and edit it with you.' },
  { title: 'Come back to it', text: 'Files you make or open are listed here.' },
];

/** Shown in place of the file list until there is a first file. */
export function GettingStarted({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="mt-6 rounded-3xl bg-ink-850 p-6 sm:p-8">
      <p className="font-display text-xl font-bold text-fg">No files yet. Here’s how to start.</p>
      <ol className="mt-6 grid gap-6 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fg text-sm font-semibold text-ink-950">{i + 1}</span>
            <div>
              <p className="font-semibold text-fg">{s.title}</p>
              <p className="mt-1 text-sm text-slate-400">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      {!signedIn && <p className="mt-6 text-sm text-slate-400">You’re not signed in, so this list stays in this browser. Sign in to see your files on any device.</p>}
    </div>
  );
}
