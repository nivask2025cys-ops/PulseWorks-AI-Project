const { splitText } = require('../services/documentRag');

describe('document text chunking', () => {
  test('returns no chunks for empty text', () => {
    expect(splitText('   ')).toEqual([]);
  });
  test('splits long text into overlapping bounded chunks', () => {
    const input = Array.from({ length: 500 }, (_, i) => `word${i}`).join(' ');
    const chunks = splitText(input, 250, 40);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every(chunk => chunk.length <= 250)).toBe(true);
    expect(chunks.join(' ').length).toBeGreaterThan(input.length);
  });
  test('normalizes whitespace', () => {
    expect(splitText('alpha   beta\n gamma')).toEqual(['alpha beta gamma']);
  });
});
