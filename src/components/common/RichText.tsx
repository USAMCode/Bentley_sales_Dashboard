import { Fragment } from 'react';

/** Renders text with **bold** markers as <b> — a safe alternative to innerHTML for generated insights. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => (i % 2 ? <b key={i} className="font-semibold text-ink">{part}</b> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}
