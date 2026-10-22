import '@testing-library/jest-dom';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

class WorkerMock {
  url: string;
  onmessage: any = null;
  onerror: any = null;
  constructor(stringUrl: string) {
    this.url = stringUrl;
  }
  postMessage() {}
  terminate() {}
  addEventListener() {}
  removeEventListener() {}
}

(global as any).Worker = WorkerMock;

if (typeof URL.createObjectURL === 'undefined' || URL.createObjectURL) {
  URL.createObjectURL = (blob: any) => `blob:mock-${blob?.name || 'file'}`;
  URL.revokeObjectURL = () => {};
}

