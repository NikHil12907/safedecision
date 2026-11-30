import '@testing-library/jest-dom/vitest';
import 'vitest-axe/extend-expect';
import { beforeEach, vi } from 'vitest';

beforeEach(() => {
  window.localStorage.clear();
  delete window.__SAFEDECISION_MOCK_SPEECH__;

  if (!('speechSynthesis' in window)) {
    Object.defineProperty(window, 'speechSynthesis', {
      writable: true,
      configurable: true,
      value: {
        speak: vi.fn(),
        cancel: vi.fn(),
        getVoices: vi.fn(() => []),
      },
    });
  }
});
