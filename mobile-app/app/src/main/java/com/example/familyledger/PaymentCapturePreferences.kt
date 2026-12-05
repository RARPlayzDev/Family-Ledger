package com.example.familyledger

import android.content.Context
import org.json.JSONObject

/**
 * SharedPreferences store for payment auto-capture settings, pending payment
 * payloads (if the WebView was cold-starting), and short-window deduplication.
 */
object PaymentCapturePreferences {

    private const val PREFS_NAME = "familyledger_payment_capture"
    private const val KEY_AUTO_POPUP_ENABLED = "auto_popup_enabled"
    private const val KEY_PENDING_PAYMENT_JSON = "pending_payment_json"
    private const val KEY_LAST_AMOUNT_PAISE = "last_amount_paise"
    private const val KEY_LAST_DETECTED_AT = "last_detected_at"
    private const val KEY_SETUP_PROMPTED = "setup_prompted"
    private const val KEY_LAST_CACHED_VERSION = "last_cached_version"
    private const val KEY_DIAGNOSTIC_LOG = "diagnostic_log"

    private const val DEDUP_WINDOW_MS = 20_000L

    fun hasPromptedSetup(context: Context): Boolean =
        prefs(context).getBoolean(KEY_SETUP_PROMPTED, false)

    fun markSetupPrompted(context: Context) {
        prefs(context).edit().putBoolean(KEY_SETUP_PROMPTED, true).apply()
    }

    fun shouldClearCacheForVersion(context: Context, versionCode: Int): Boolean {
        val p = prefs(context)
        val last = p.getInt(KEY_LAST_CACHED_VERSION, -1)
        if (last == versionCode) return false
        p.edit().putInt(KEY_LAST_CACHED_VERSION, versionCode).apply()
        return true
    }

    fun isAutoPopupEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_AUTO_POPUP_ENABLED, true)

    fun setAutoPopupEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_AUTO_POPUP_ENABLED, enabled).apply()
    }

    fun isDuplicateAndRecord(context: Context, amountPaise: Long, nowMs: Long = System.currentTimeMillis()): Boolean {
        val p = prefs(context)
        val lastAmount = p.getLong(KEY_LAST_AMOUNT_PAISE, -1L)
        val lastAt = p.getLong(KEY_LAST_DETECTED_AT, 0L)
        if (lastAmount == amountPaise && nowMs - lastAt in 0..DEDUP_WINDOW_MS) {
            return true
        }
        p.edit()
            .putLong(KEY_LAST_AMOUNT_PAISE, amountPaise)
            .putLong(KEY_LAST_DETECTED_AT, nowMs)
            .apply()
        return false
    }

    fun savePendingPayment(context: Context, payment: ParsedPayment) {
        prefs(context).edit().putString(KEY_PENDING_PAYMENT_JSON, toJson(payment)).apply()
    }

    fun consumePendingPaymentJson(context: Context): String? {
        val p = prefs(context)
        val json = p.getString(KEY_PENDING_PAYMENT_JSON, null)
        if (!json.isNullOrEmpty()) {
            p.edit().remove(KEY_PENDING_PAYMENT_JSON).apply()
        }
        return json
    }

    fun toJson(payment: ParsedPayment): String {
        return JSONObject().apply {
            put("amount", payment.amount)
            put("merchant", payment.merchant)
            put("paymentMethod", payment.paymentMethod)
            put("categoryHint", payment.categoryHint)
            put("note", payment.note)
            put("sourceApp", payment.sourceApp)
        }.toString()
    }

    fun appendDiagnosticLog(context: Context, entry: String) {
        val p = prefs(context)
        val existing = p.getString(KEY_DIAGNOSTIC_LOG, "") ?: ""
        val lines = (listOf(entry) + existing.lines().filter { it.isNotBlank() }).take(8)
        p.edit().putString(KEY_DIAGNOSTIC_LOG, lines.joinToString("\n")).apply()
    }

    fun getDiagnosticLog(context: Context): String =
        prefs(context).getString(KEY_DIAGNOSTIC_LOG, "") ?: ""

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
}
