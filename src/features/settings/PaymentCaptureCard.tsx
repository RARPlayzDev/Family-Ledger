import { useCallback, useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Smartphone, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  getPaymentCaptureStatus,
  isPaymentCaptureSupported,
  openNotificationListenerSettings,
  openOverlaySettings,
  requestPostNotifications,
  setAutoPopupEnabled,
  triggerTestPaymentPopup,
  type PaymentCaptureStatus,
} from '@/lib/native-bridge';

/**
 * Android-only settings card for automatic payment detection and expense popup.
 * Hidden in regular web browsers where `window.FamilyLedgerAndroid` is absent.
 */
export function PaymentCaptureCard() {
  const supported = isPaymentCaptureSupported();
  const [status, setStatus] = useState<PaymentCaptureStatus>(() => getPaymentCaptureStatus());

  const refreshStatus = useCallback(() => {
    setStatus(getPaymentCaptureStatus());
  }, []);

  useEffect(() => {
    if (!supported) return;
    const onFocus = () => refreshStatus();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshStatus();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [supported, refreshStatus]);

  if (!supported) return null;

  const toggleAutoPopup = () => {
    const next = !status.autoPopupEnabled;
    setAutoPopupEnabled(next);
    setStatus((prev) => ({ ...prev, autoPopupEnabled: next }));
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="size-4 text-accent" />
            <CardTitle>Automatic payment popup</CardTitle>
          </div>
          <Badge tone={status.notificationAccess && status.autoPopupEnabled ? 'accent' : 'neutral'}>
            {status.notificationAccess && status.autoPopupEnabled ? 'Active' : 'Setup needed'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-content-muted">
          Detects UPI, card, and bank payment notifications on this phone and opens the Add Expense
          popup pre-filled with amount, merchant, payment type, and category.
        </p>

        <div className="space-y-2.5 rounded-lg border border-line bg-surface-sunken p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-content">1. Notification access</p>
              <p className="text-2xs text-content-subtle">
                Required to read payment notifications from GPay, PhonePe, Paytm, and bank SMS.
              </p>
            </div>
            {status.notificationAccess ? (
              <Badge tone="accent" className="shrink-0">
                <CheckCircle2 className="mr-1 size-3" />
                Enabled
              </Badge>
            ) : (
              <Button size="sm" variant="secondary" onClick={openNotificationListenerSettings}>
                Enable
              </Button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-content">2. Display over other apps</p>
              <p className="text-2xs text-content-subtle">
                Lets the expense popup appear automatically right after a payment.
              </p>
            </div>
            {status.overlayPermission ? (
              <Badge tone="accent" className="shrink-0">
                <CheckCircle2 className="mr-1 size-3" />
                Enabled
              </Badge>
            ) : (
              <Button size="sm" variant="secondary" onClick={openOverlaySettings}>
                Enable
              </Button>
            )}
          </div>

          {!status.postNotifications ? (
            <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-content">3. Alert notifications</p>
                <p className="text-2xs text-content-subtle">
                  Shows a quick-add heads-up banner if auto-popup is blocked.
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={requestPostNotifications}>
                Allow
              </Button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant={status.autoPopupEnabled ? 'secondary' : 'primary'}
            size="sm"
            onClick={toggleAutoPopup}
          >
            <BellRing className="mr-1.5 size-3.5" />
            {status.autoPopupEnabled ? 'Pause auto-popup' : 'Resume auto-popup'}
          </Button>

          <Button type="button" variant="outline" size="sm" onClick={triggerTestPaymentPopup}>
            <Sparkles className="mr-1.5 size-3.5" />
            Test payment popup
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
