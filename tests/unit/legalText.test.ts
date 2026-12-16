import { describe, expect, it } from 'vitest';
import { headingId, parseLegalText } from '../../lib/legalText';
import { LEGAL_DEFAULTS, LEGAL_KEYS, legalHref } from '../../lib/legalDefaults';

describe('parseLegalText', () => {
  it('reads headings, lists and paragraphs', () => {
    expect(
      parseLegalText('Intro line one\nline two\n\n## 2. Your data rights\n- see\n- delete\nAfter'),
    ).toEqual([
      { type: 'paragraph', text: 'Intro line one line two' },
      { type: 'heading', text: '2. Your data rights', id: 'your-data-rights' },
      { type: 'list', items: ['see', 'delete'] },
      { type: 'paragraph', text: 'After' },
    ]);
  });

  it('keeps markup as plain text', () => {
    expect(parseLegalText('<script>alert(1)</script>')).toEqual([
      { type: 'paragraph', text: '<script>alert(1)</script>' },
    ]);
  });
});

describe('the built-in drafts', () => {
  it('have headings for every anchor the app links to', () => {
    const ids = LEGAL_KEYS.flatMap((key) =>
      parseLegalText(LEGAL_DEFAULTS[key]).flatMap((b) => (b.type === 'heading' ? [b.id] : [])),
    );
    expect(ids).toContain(headingId('Your data rights'));
    expect(ids).toContain('listings-and-viewings');
  });

  it('are linked from the footer labels', () => {
    expect(legalHref('Terms of Service')).toBe('/terms');
    expect(legalHref('Privacy Policy')).toBe('/privacy');
    expect(legalHref('Careers')).toBeNull();
  });
});
