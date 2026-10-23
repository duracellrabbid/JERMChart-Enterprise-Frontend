import { renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useAccessibleModal } from '../../../components/common/useAccessibleModal';

describe('useAccessibleModal hook', () => {
  let container: HTMLDivElement;
  let btn1: HTMLButtonElement;
  let btn2: HTMLButtonElement;
  let triggerBtn: HTMLButtonElement;

  beforeEach(() => {
    container = document.createElement('div');
    btn1 = document.createElement('button');
    btn1.textContent = 'Button 1';
    btn2 = document.createElement('button');
    btn2.textContent = 'Button 2';
    triggerBtn = document.createElement('button');
    triggerBtn.textContent = 'Trigger';

    container.appendChild(btn1);
    container.appendChild(btn2);
    document.body.appendChild(triggerBtn);
    document.body.appendChild(container);
    triggerBtn.focus();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('restores focus when modal is closed', () => {
    const onClose = vi.fn();
    const { rerender } = renderHook(
      ({ isOpen }) => useAccessibleModal({ isOpen, onClose }),
      { initialProps: { isOpen: true } }
    );

    expect(document.activeElement).toBe(triggerBtn);

    rerender({ isOpen: false });
    expect(document.activeElement).toBe(triggerBtn);
  });

  it('calls onClose when Escape key is pressed', () => {
    const onClose = vi.fn();
    renderHook(() => useAccessibleModal({ isOpen: true, onClose }));

    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    const stopPropagationSpy = vi.spyOn(event, 'stopPropagation');
    window.dispatchEvent(event);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(stopPropagationSpy).toHaveBeenCalled();
  });

  it('ignores other keys', () => {
    const onClose = vi.fn();
    renderHook(() => useAccessibleModal({ isOpen: true, onClose }));

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
    window.dispatchEvent(event);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('traps Tab focus forward and backward', () => {
    const onClose = vi.fn();
    const { result } = renderHook(() => useAccessibleModal({ isOpen: true, onClose }));

    // Assign ref manually to simulate attached DOM
    Object.defineProperty(result.current.modalRef, 'current', {
      value: container,
      writable: true,
    });

    // Test forward wrap: activeElement is btn2 (last), press Tab
    btn2.focus();
    const tabForwardEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(tabForwardEvent);
    expect(document.activeElement).toBe(btn1);

    // Test backward wrap: activeElement is btn1 (first), press Shift+Tab
    btn1.focus();
    const tabBackwardEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(tabBackwardEvent);
    expect(document.activeElement).toBe(btn2);

    // Test non-wrapping Tab and Shift+Tab
    btn1.focus();
    const tabNormalEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(tabNormalEvent);
    expect(tabNormalEvent.defaultPrevented).toBe(false);

    btn2.focus();
    const shiftTabNormalEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(shiftTabNormalEvent);
    expect(shiftTabNormalEvent.defaultPrevented).toBe(false);
  });

  it('handles Tab when no focusable elements are present', () => {
    const emptyContainer = document.createElement('div');
    document.body.appendChild(emptyContainer);

    const onClose = vi.fn();
    const { result } = renderHook(() => useAccessibleModal({ isOpen: true, onClose }));

    Object.defineProperty(result.current.modalRef, 'current', {
      value: emptyContainer,
      writable: true,
    });

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('cleans up event listener on unmount', () => {
    const onClose = vi.fn();
    const removeSpy = vi.spyOn(window, 'removeEventListener');

    const { unmount } = renderHook(() => useAccessibleModal({ isOpen: true, onClose }));
    unmount();

    expect(removeSpy).toHaveBeenCalledWith('keydown', expect.any(Function));
  });
});
