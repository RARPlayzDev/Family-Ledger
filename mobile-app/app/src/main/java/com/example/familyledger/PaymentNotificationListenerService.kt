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
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim()
        val regularText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim()
        val linesText = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
            ?.mapNotNull { it?.toString()?.trim()?.takeIf(String::isNotEmpty) }
            ?.joinToString(" · ")
        val text = listOfNotNull(
            bigText?.takeIf(String::isNotEmpty),
            regularText?.takeIf(String::isNotEmpty),
            linesText?.takeIf(String::isNotEmpty),
        ).distinct().joinToString(" · ")

        val parsed = PaymentNotificationParser.parse(packageName, title, text)
        if (parsed == null) {
            val preview = listOfNotNull(title, text)
                .joinToString(" · ")
                .replace("\n", " ")
                .take(70)
            if (preview.isNotBlank() && !preview.lowercase().contains("otp")) {
                PaymentCapturePreferences.appendDiagnosticLog(
                    this,
                    "SKIP [$packageName]: $preview",
                )
            }
            return
        }
        if (PaymentCapturePreferences.isDuplicateAndRecord(this, parsed.amountPaise)) {
            PaymentCapturePreferences.appendDiagnosticLog(
                this,
                "DUP ₹${parsed.amount} [$packageName]",
            )
            return
        }

        PaymentCapturePreferences.appendDiagnosticLog(
            this,
            "MATCH ₹${parsed.amount} ${parsed.merchant} [$packageName]",
        )
        PaymentPopupDispatcher.dispatch(this, parsed)
    }
}
