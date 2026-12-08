import { reviewToPlainText } from './review-text';

describe('reviewToPlainText', () => {
  it('returns an empty string for empty input', () => {
    expect(reviewToPlainText(null)).toBe('');
    expect(reviewToPlainText(undefined)).toBe('');
    expect(reviewToPlainText('')).toBe('');
  });

  it('strips html tags', () => {
    expect(reviewToPlainText('<em>\'Dune\'</em> is <b>great</b>')).toBe('\'Dune\' is great');
    expect(reviewToPlainText('See <a href="https://x.test">this</a>.')).toBe('See this.');
  });

  it('decodes html entities', () => {
    expect(reviewToPlainText('Tom &amp; Jerry &#8217;s &quot;fun&quot; &#x26;')).toBe(
      'Tom & Jerry ’s "fun" &',
    );
    expect(reviewToPlainText('a &unknown; b')).toBe('a &unknown; b');
  });

  it('turns block tags into line breaks', () => {
    expect(reviewToPlainText('<p>One</p><p>Two</p>')).toBe('One\n\nTwo');
    expect(reviewToPlainText('One<br>Two')).toBe('One\nTwo');
  });

  it('removes light markdown', () => {
    expect(reviewToPlainText('**Bold** and _italic_ and [link](http://a.b)')).toBe(
      'Bold and italic and link',
    );
    expect(reviewToPlainText('## Title\n> quoted')).toBe('Title\nquoted');
  });

  it('keeps snake_case words intact', () => {
    expect(reviewToPlainText('some_var_name')).toBe('some_var_name');
  });
});
