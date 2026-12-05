package com.example.familyledger

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Listens for UPI, card, and bank SMS payment notifications in the background
 * and triggers the pre-filled Add Expense popup.
 */
class PaymentNotificationListenerService : NotificationListenerService() {

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val statusBarNotification = sbn ?: return
        val packageName = statusBarNotification.packageName ?: return
        if (packageName == applicationContext.packageName) return

        val notification = statusBarNotification.notification ?: return
        if ((notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        if (!PaymentCapturePreferences.isAutoPopupEnabled(this)) return

        val extras = notification.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
        val text = bigText ?: extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()

        val parsed = PaymentNotificationParser.parse(packageName, title, text) ?: return
        if (PaymentCapturePreferences.isDuplicateAndRecord(this, parsed.amountPaise)) return

        PaymentPopupDispatcher.dispatch(this, parsed)
    }
}
