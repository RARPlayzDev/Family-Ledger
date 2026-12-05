package com.example.familyledger

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * Launches the pre-filled Add Expense popup when a payment is detected.
 *
 * When "Display over other apps" is granted, the Activity pops up immediately
 * on top of the payment app. A high-priority heads-up notification is also
 * posted (when notification permission is granted) as a reliable fallback.
 */
object PaymentPopupDispatcher {

    const val EXTRA_PAYMENT_JSON = "com.example.familyledger.EXTRA_PAYMENT_JSON"
    private const val CHANNEL_ID = "payment_capture_alerts"
    private const val NOTIFICATION_ID = 4001
    private const val TAG = "PaymentPopupDispatcher"

    fun dispatch(context: Context, payment: ParsedPayment, forceImmediateLaunch: Boolean = false) {
        val json = PaymentCapturePreferences.toJson(payment)
        PaymentCapturePreferences.savePendingPayment(context, payment)

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_SINGLE_TOP or
                Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_PAYMENT_JSON, json)
        }

        val canPopOverApps = forceImmediateLaunch ||
            Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
            Settings.canDrawOverlays(context)

        if (!forceImmediateLaunch && PaymentOverlayManager.canDrawOverlay(context)) {
            PaymentOverlayManager.show(context, payment)
        } else if (canPopOverApps) {
            try {
                context.startActivity(launchIntent)
            } catch (e: Exception) {
                Log.w(TAG, "Direct popup launch failed; falling back to notification", e)
            }
        }

        if (!forceImmediateLaunch) {
            postHeadsUpNotification(context, payment, launchIntent)
        }
    }

    private fun postHeadsUpNotification(
        context: Context,
        payment: ParsedPayment,
        launchIntent: Intent,
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }

        ensureChannel(context)

        val pendingIntent = PendingIntent.getActivity(
            context,
            NOTIFICATION_ID,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val title = context.getString(R.string.payment_notification_title, payment.amount)
        val body = if (payment.merchant.isNotBlank()) {
            context.getString(R.string.payment_notification_body_merchant, payment.merchant)
        } else {
            context.getString(R.string.payment_notification_body_generic)
        }

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_logo)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .setFullScreenIntent(pendingIntent, true)
            .build()

        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
    }

    private fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return

        val channel = NotificationChannel(
            CHANNEL_ID,
            context.getString(R.string.payment_channel_name),
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = context.getString(R.string.payment_channel_description)
        }
        manager.createNotificationChannel(channel)
    }
}
