import { describe, it, expect, vi, beforeEach } from 'vitest';

const renderMock = vi.fn();
vi.mock('react-dom/client', () => ({
  createRoot: vi.fn(() => ({
    render: renderMock,
  })),
}));

describe('super-admin main entrypoint', () => {
  beforeEach(() => {
    vi.resetModules();
    renderMock.mockClear();
    document.body.innerHTML = '';
  });

  it('mounts SuperAdminApp when #root element is present and skips when absent', async () => {
    // 1. Without #root
    await import('../../super-admin/main');
    expect(renderMock).not.toHaveBeenCalled();

    // 2. With #root
    vi.resetModules();
    const rootDiv = document.createElement('div');
    rootDiv.id = 'root';
    document.body.appendChild(rootDiv);

    await import('../../super-admin/main');
    expect(renderMock).toHaveBeenCalledTimes(1);
  }, 15000);
});
