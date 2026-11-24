import { CONTENT_SCRIPT_FILE } from '@/shared/messages';

describe('iskelet', () => {
  it('content script yolu WXT çıktı yoluyla eşleşir', () => {
    expect(CONTENT_SCRIPT_FILE).toBe('content-scripts/content.js');
  });
});
