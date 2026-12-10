import '@testing-library/jest-dom/vitest';

// jsdom lacks a few browser APIs the app uses; provide minimal test doubles.

if (typeof window !== 'undefined') {
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }

  if (!('ResizeObserver' in window)) {
    class ResizeObserverStub {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    (window as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;
  }

  if (!window.URL.createObjectURL) {
    window.URL.createObjectURL = () => 'blob:test';
    window.URL.revokeObjectURL = () => undefined;
  }

  // Some jsdom versions lack Blob.arrayBuffer; polyfill via FileReader.
  const proto = window.Blob.prototype as unknown as { arrayBuffer?: () => Promise<ArrayBuffer> };
  if (typeof proto.arrayBuffer !== 'function') {
    proto.arrayBuffer = function (this: Blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error ?? new Error('read failed'));
        reader.readAsArrayBuffer(this);
      });
    };
  }
}
