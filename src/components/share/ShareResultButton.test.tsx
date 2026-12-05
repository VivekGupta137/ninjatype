import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import ShareResultButton, { DEFAULT_SHARE_NAME, shareName } from './ShareResultButton';
import { readSharedSearch } from '@/lib/shareResult';

test('share name falls back through valid candidates to the default', () => {
    expect(shareName('', '  Ada  ', 'Account')).toBe('Ada');
    expect(shareName('<bad>', undefined, null)).toBe(DEFAULT_SHARE_NAME);
    expect(shareName('Racer', 'Ada')).toBe('Racer');
});

test('the share key links straight to the /share/ editor (no dialog)', () => {
    const html = renderToStaticMarkup(<ShareResultButton result={{ wpm: 72, accuracy: 97, speed: 'raw', challenge: 'time', duration: 30 }} label="Share result" />);
    const href = html.match(/href="([^"]+)"/)![1].replace(/&amp;/g, '&');
    expect(html).toContain('<a ');
    expect(html).not.toContain('aria-haspopup');
    expect(href.startsWith('/share/?result=')).toBe(true);
    expect(readSharedSearch(href.slice('/share/'.length))).toMatchObject({ username: DEFAULT_SHARE_NAME, wpm: 72, accuracy: 97 });
});
