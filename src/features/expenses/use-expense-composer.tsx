import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { PaymentMethod } from '@/types/database';
import type { ExpenseWithRelations } from '@/types/domain';
import { ExpenseFormDialog } from '@/features/expenses/ExpenseFormDialog';
import {
  consumePendingPayment,
  normalizePaymentMethod,
  subscribePaymentDetected,
  type DetectedPayment,
} from '@/lib/native-bridge';

/**
 * Global expense composer.
 *
 * The "add expense" action must be reachable from every screen (top bar on
 * mobile and desktop, dashboard shortcuts, empty states, budget rows) without
 * each page owning a copy of the dialog. The provider renders one dialog instance
 * and hands out imperative openers.
 */

export type OpenCreateOptions = {
  date?: string;
  categoryId?: string | null;
  amount?: string;
  merchant?: string;
  paymentMethod?: PaymentMethod;
  note?: string;
  categoryHint?: string;
  sourceLabel?: string;
};

type ComposerTarget = {
  expense: ExpenseWithRelations | null;
  presetDate?: string;
  presetCategoryId?: string | null;
  presetAmount?: string;
  presetMerchant?: string;
  presetPaymentMethod?: PaymentMethod;
  presetNote?: string;
  presetCategoryHint?: string;
  presetSourceLabel?: string;
};

export type ExpenseComposerContextValue = {
  openCreate: (options?: OpenCreateOptions) => void;
  openEdit: (expense: ExpenseWithRelations) => void;
  close: () => void;
  isOpen: boolean;
};

const ExpenseComposerContext = createContext<ExpenseComposerContextValue | null>(null);

export function ExpenseComposerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<ComposerTarget>({ expense: null });
  const location = useLocation();
  const navigate = useNavigate();

  const openCreate = useCallback((options?: OpenCreateOptions) => {
    setTarget({
      expense: null,
      presetDate: options?.date,
      presetCategoryId: options?.categoryId,
      presetAmount: options?.amount,
      presetMerchant: options?.merchant,
      presetPaymentMethod: options?.paymentMethod,
      presetNote: options?.note,
      presetCategoryHint: options?.categoryHint,
      presetSourceLabel: options?.sourceLabel,
    });
    setOpen(true);
  }, []);

  const openFromDetectedPayment = useCallback(
    (payment: DetectedPayment) => {
      openCreate({
        amount: payment.amount,
        merchant: payment.merchant,
        paymentMethod: payment.paymentMethod ?? 'upi',
        note: payment.note,
        categoryHint: payment.categoryHint,
        sourceLabel: payment.sourceApp ? `${payment.sourceApp} payment` : 'phone payment',
      });
    },
    [openCreate],
  );

  // Open automatically when launched from an Android payment notification or deep link.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('quickAdd') === '1') {
      const amount = params.get('amount')?.trim() ?? '';
      if (amount) {
        openFromDetectedPayment({
          amount,
          merchant: params.get('merchant') ?? undefined,
          paymentMethod: normalizePaymentMethod(params.get('paymentMethod')),
          categoryHint: params.get('categoryHint') ?? undefined,
          note: params.get('note') ?? undefined,
          sourceApp: params.get('sourceApp') ?? undefined,
        });
      }
      navigate(location.pathname, { replace: true });
      return;
    }

    const pending = consumePendingPayment();
    if (pending) {
      openFromDetectedPayment(pending);
    }
  }, [location.pathname, location.search, navigate, openFromDetectedPayment]);

  // Listen for live payment events while the WebView is already mounted.
  useEffect(() => {
    return subscribePaymentDetected(openFromDetectedPayment);
  }, [openFromDetectedPayment]);

  const openEdit = useCallback((expense: ExpenseWithRelations) => {
    setTarget({ expense });
    setOpen(true);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  const value = useMemo<ExpenseComposerContextValue>(
    () => ({ openCreate, openEdit, close, isOpen: open }),
    [openCreate, openEdit, close, open],
  );

  return (
    <ExpenseComposerContext.Provider value={value}>
      {children}
      <ExpenseFormDialog
        open={open}
        onOpenChange={setOpen}
        expense={target.expense}
        presetDate={target.presetDate}
        presetCategoryId={target.presetCategoryId}
        presetAmount={target.presetAmount}
        presetMerchant={target.presetMerchant}
        presetPaymentMethod={target.presetPaymentMethod}
        presetNote={target.presetNote}
        presetCategoryHint={target.presetCategoryHint}
        presetSourceLabel={target.presetSourceLabel}
      />
    </ExpenseComposerContext.Provider>
  );
}

export function useExpenseComposer(): ExpenseComposerContextValue {
  const context = useContext(ExpenseComposerContext);
  if (!context) {
    throw new Error('useExpenseComposer must be used inside <ExpenseComposerProvider>');
  }
  return context;
}
