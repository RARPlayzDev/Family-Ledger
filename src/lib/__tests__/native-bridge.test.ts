import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PAYMENT_DETECTED_EVENT,
  consumePendingPayment,
  initPullToRefreshGuard,
  setPullToRefreshEnabled,
  subscribePaymentDetected,
} from '@/lib/native-bridge';
import { matchCategoryByHint } from '@/features/expenses/schema';
import type { Category } from '@/types/domain';

/** MutationObserver callbacks run on the microtask queue; a timer flush covers it. */
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('setPullToRefreshEnabled', () => {
  it('is a no-op when the shell is not present', () => {
    expect(() => setPullToRefreshEnabled(false)).not.toThrow();
  });

  it('forwards to the shell when present', () => {
    const setPull = vi.fn();
    window.FamilyLedgerAndroid = {
      saveBase64: () => 'saved',
      appVersion: () => '0.0.0-test',
      setPullToRefreshEnabled: setPull,
    };

    setPullToRefreshEnabled(false);
    setPullToRefreshEnabled(true);

    expect(setPull).toHaveBeenNthCalledWith(1, false);
    expect(setPull).toHaveBeenNthCalledWith(2, true);
    delete window.FamilyLedgerAndroid;
  });
});

describe('initPullToRefreshGuard', () => {
  const setPull = vi.fn();

  beforeAll(() => {
    initPullToRefreshGuard();
  });

  beforeEach(() => {
    setPull.mockClear();
    window.FamilyLedgerAndroid = {
      saveBase64: () => 'saved',
      appVersion: () => '0.0.0-test',
      setPullToRefreshEnabled: setPull,
    };
  });

  afterEach(() => {
    document.body.innerHTML = '';
    delete window.FamilyLedgerAndroid;
  });

  it('disables refresh while a dialog is mounted and restores it on close', async () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    await flush();
    expect(setPull).toHaveBeenLastCalledWith(false);

    dialog.remove();
    await flush();
    expect(setPull).toHaveBeenLastCalledWith(true);
  });

  it('treats alert dialogs the same way', async () => {
    const alert = document.createElement('div');
    alert.setAttribute('role', 'alertdialog');
    document.body.appendChild(alert);
    await flush();
    expect(setPull).toHaveBeenLastCalledWith(false);

    alert.remove();
    await flush();
    expect(setPull).toHaveBeenLastCalledWith(true);
  });

  it('leaves refresh alone while a non-modal overlay is open', async () => {
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    document.body.appendChild(menu);
    await flush();
    expect(setPull).not.toHaveBeenCalledWith(false);
    menu.remove();
  });

  it('keeps a single observer even when initialised twice', async () => {
    initPullToRefreshGuard();
    initPullToRefreshGuard();
    setPull.mockClear();

    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    await flush();
    expect(setPull).toHaveBeenCalledTimes(1);
    expect(setPull).toHaveBeenCalledWith(false);

    dialog.remove();
    await flush();
    expect(setPull).toHaveBeenCalledTimes(2);
    expect(setPull).toHaveBeenLastCalledWith(true);
  });
});

describe('payment capture bridge', () => {
  afterEach(() => {
    delete window.FamilyLedgerAndroid;
  });

  it('consumes pending payment JSON from the Android bridge', () => {
    window.FamilyLedgerAndroid = {
      saveBase64: () => 'saved',
      appVersion: () => '0.0.0-test',
      consumePendingPayment: () =>
        JSON.stringify({
          amount: '249.50',
          merchant: 'Swiggy',
          paymentMethod: 'upi',
          categoryHint: 'food',
          sourceApp: 'GPay',
        }),
    };

    expect(consumePendingPayment()).toEqual({
      amount: '249.50',
      merchant: 'Swiggy',
      paymentMethod: 'upi',
      categoryHint: 'food',
      sourceApp: 'GPay',
      note: undefined,
    });
  });

  it('delivers live payment-detected events to subscribers', () => {
    const onPayment = vi.fn();
    const unsubscribe = subscribePaymentDetected(onPayment);

    window.dispatchEvent(
      new CustomEvent(PAYMENT_DETECTED_EVENT, {
        detail: { amount: '1250', merchant: 'Blinkit', paymentMethod: 'card' },
      }),
    );

    expect(onPayment).toHaveBeenCalledWith({
      amount: '1250',
      merchant: 'Blinkit',
      paymentMethod: 'card',
      categoryHint: undefined,
      note: undefined,
      sourceApp: undefined,
    });
    unsubscribe();
  });

  it('matches category hints against active household categories', () => {
    const categories: Category[] = [
      {
        id: 'cat-food',
        household_id: 'h1',
        name: 'Food & Dining',
        icon: 'Utensils',
        color: '#9AE6B4',
        is_active: true,
        is_system: false,
        created_by: null,
        created_at: '',
      },
      {
        id: 'cat-archived',
        household_id: 'h1',
        name: 'Groceries',
        icon: 'ShoppingBag',
        color: '#68D391',
        is_active: false,
        is_system: false,
        created_by: null,
        created_at: '',
      },
    ];

    expect(matchCategoryByHint(categories, 'food')).toBe('cat-food');
    expect(matchCategoryByHint(categories, 'groceries')).toBeNull();
  });
});