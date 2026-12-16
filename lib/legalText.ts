// The plain-text format of the Terms and Privacy pages. Deliberately small, so an admin can edit it
// in a text box and nothing typed there is ever treated as HTML:
//   ## Heading          a section heading (also its link target)
//   - item              a bulleted list
//   anything else       a paragraph; a blank line ends it

export type LegalBlock =
  | { type: 'heading'; text: string; id: string }
  | { type: 'list'; items: string[] }
  | { type: 'paragraph'; text: string };

/** "Your data rights" -> "your-data-rights". */
export const headingId = (text: string) =>
  text
    .toLowerCase()
    .replace(/^\d+\.\s*/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export function parseLegalText(body: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  let items: string[] = [];

  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
    if (items.length) blocks.push({ type: 'list', items });
    paragraph = [];
    items = [];
  };

  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
    } else if (line.startsWith('## ')) {
      flush();
      const text = line.slice(3).trim();
      blocks.push({ type: 'heading', text, id: headingId(text) });
    } else if (line.startsWith('- ')) {
      if (paragraph.length) flush();
      items.push(line.slice(2).trim());
    } else {
      if (items.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}
