import { parseLegalText } from '@/lib/legalText';

/** Renders the plain-text legal format (lib/legalText.ts) as headings, lists and paragraphs. */
export function LegalText({ body }: { body: string }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed break-words text-gray-700">
      {parseLegalText(body).map((block, i) => {
        if (block.type === 'heading') {
          return (
            <h2 key={i} id={block.id} className="scroll-mt-6 pt-4 text-lg font-bold text-gray-900">
              {block.text}
            </h2>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5">
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{block.text}</p>;
      })}
    </div>
  );
}
