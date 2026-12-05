import type { PaymentMethod } from '@/types/database';

/**
 * Helpers for the Android shell's JavaScript bridge (see
 * `mobile-app/app/src/main/java/com/example/familyledger/MainActivity.kt`).
 *
 * Every helper is a no-op in a plain browser: the shell injects
 * `window.FamilyLedgerAndroid` only inside the FamilyLedger WebView, and
 * `src/lib/download.ts` owns the global declaration.
 */

export type DetectedPayment = {
  amount: string;
  merchant?: string;
  paymentMethod?: PaymentMethod;
  categoryHint?: string;
  note?: string;
  sourceApp?: string;
};

export type PaymentCaptureStatus = {
  supported: boolean;
  notificationAccess: boolean;
  overlayPermission: boolean;
  postNotifications: boolean;
  autoPopupEnabled: boolean;
};

export const PAYMENT_DETECTED_EVENT = 'familyledger:payment-detected';

const VALID_PAYMENT_METHODS: ReadonlySet<string> = new Set([
  'upi',
  'cash',
  'card',
  'bank_transfer',
  'other',
]);

export function normalizePaymentMethod(value: unknown): PaymentMethod | undefined {
  return typeof value === 'string' && VALID_PAYMENT_METHODS.has(value)
    ? (value as PaymentMethod)
    : undefined;
}

export function isPaymentCaptureSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.FamilyLedgerAndroid?.getPaymentCaptureStatus === 'function'
  );
}

export function getPaymentCaptureStatus(): PaymentCaptureStatus {
  const raw = window.FamilyLedgerAndroid?.getPaymentCaptureStatus?.();
  if (!raw) {
    return {
      supported: false,
      notificationAccess: false,
      overlayPermission: false,
      postNotifications: false,
      autoPopupEnabled: false,
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PaymentCaptureStatus>;
    return {
      supported: true,
      notificationAccess: Boolean(parsed.notificationAccess),
      overlayPermission: Boolean(parsed.overlayPermission),
      postNotifications: Boolean(parsed.postNotifications),
      autoPopupEnabled: Boolean(parsed.autoPopupEnabled),
    };
  } catch {
    return {
      supported: false,
      notificationAccess: false,
      overlayPermission: false,
      postNotifications: false,
      autoPopupEnabled: false,
    };
  }
}

export function openNotificationListenerSettings(): void {
  window.FamilyLedgerAndroid?.openNotificationListenerSettings?.();
}

export function openOverlaySettings(): void {
  window.FamilyLedgerAndroid?.openOverlaySettings?.();
}

export function requestPostNotifications(): void {
  window.FamilyLedgerAndroid?.requestPostNotifications?.();
}

export function setAutoPopupEnabled(enabled: boolean): void {
  window.FamilyLedgerAndroid?.setAutoPopupEnabled?.(enabled);
}

export function triggerTestPaymentPopup(): void {
  window.FamilyLedgerAndroid?.triggerTestPaymentPopup?.();
}

export function parseDetectedPayment(raw: unknown): DetectedPayment | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const amount = typeof obj.amount === 'string' ? obj.amount.trim() : '';
  if (!amount) return null;

  return {
    amount,
    merchant: typeof obj.merchant === 'string' && obj.merchant.trim() ? obj.merchant.trim() : undefined,
    paymentMethod: normalizePaymentMethod(obj.paymentMethod),
    categoryHint:
      typeof obj.categoryHint === 'string' && obj.categoryHint.trim()
        ? obj.categoryHint.trim()
        : undefined,
    note: typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined,
    sourceApp:
      typeof obj.sourceApp === 'string' && obj.sourceApp.trim() ? obj.sourceApp.trim() : undefined,
  };
}

export function consumePendingPayment(): DetectedPayment | null {
  const raw = window.FamilyLedgerAndroid?.consumePendingPayment?.();
  if (!raw) return null;
  try {
    return parseDetectedPayment(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function subscribePaymentDetected(
  onPayment: (payment: DetectedPayment) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    const parsed = parseDetectedPayment(detail);
    if (parsed) onPayment(parsed);
  };
  window.addEventListener(PAYMENT_DETECTED_EVENT, handler);
  return () => window.removeEventListener(PAYMENT_DETECTED_EVENT, handler);
}

/**
 * Enables or disables the shell's pull-to-refresh gesture.
 *
 * `SwipeRefreshLayout` wraps the WebView and decides whether to take a
 * downward swipe for a refresh by asking whether the page can still scroll
 * up. Radix locks body scroll while a modal is open, so the page always
 * answers "I am at the top" — and a swipe inside the dialog would reload the
 * page instead of scrolling the dialog. Standing the refresh down for as long
 * as a modal is visible removes that ambiguity.
 *
 * Safe to call anywhere: without the shell the call does nothing.
 */
export function setPullToRefreshEnabled(enabled: boolean): void {
  window.FamilyLedgerAndroid?.setPullToRefreshEnabled?.(enabled);
}

/** Dialog and alert-dialog content; Radix portals both straight onto `<body>`. */
const MODAL_SELECTOR = '[role="dialog"], [role="alertdialog"]';

let observer: MutationObserver | null = null;

/**
 * Keeps the shell's pull-to-refresh flag in step with open modals: disabled
 * the moment a dialog mounts, re-enabled when the last one unmounts. Radix
 * keeps the portal in the DOM until the exit animation finishes, so the flag
 * comes back exactly when the dialog stops being interactive.
 *
 * Idempotent — calling it twice keeps the single observer.
 */
export function initPullToRefreshGuard(): void {
  if (typeof window === 'undefined' || typeof MutationObserver === 'undefined') return;
  if (observer !== null || !document.body) return;

  const sync = () => {
    setPullToRefreshEnabled(document.querySelector(MODAL_SELECTOR) === null);
  };

  observer = new MutationObserver(sync);
  // `subtree` covers portals that nest their content below a wrapper div.
  observer.observe(document.body, { childList: true, subtree: true });
  sync();
}