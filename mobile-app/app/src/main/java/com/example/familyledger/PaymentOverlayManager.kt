package com.example.familyledger

import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.InputType
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat

/**
 * Independent native floating popup drawn via WindowManager (TYPE_APPLICATION_OVERLAY).
 *
 * Unlike background `startActivity()`, `TYPE_APPLICATION_OVERLAY` works reliably on
 * Oppo / ColorOS / MIUI devices whenever "Display over other apps" is granted,
 * letting the user review/edit amount, merchant, payment type & category right on
 * top of GPay/PhonePe/Paytm and open FamilyLedger with one tap.
 */
object PaymentOverlayManager {

    private const val TAG = "PaymentOverlayManager"
    private val mainHandler = Handler(Looper.getMainLooper())
    private var currentView: View? = null

    fun canDrawOverlay(context: Context): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context)

    fun show(context: Context, payment: ParsedPayment): Boolean {
        if (!canDrawOverlay(context)) return false
        val appContext = context.applicationContext
        mainHandler.post {
            showOnMainThread(appContext, payment)
        }
        return true
    }

    fun dismiss(context: Context) {
        val appContext = context.applicationContext
        mainHandler.post {
            removeCurrentView(appContext)
        }
    }

    private fun showOnMainThread(context: Context, payment: ParsedPayment) {
        removeCurrentView(context)

        val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as? WindowManager ?: return
        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = dp(context, 48)
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_PAN
        }

        val view = buildOverlayCard(context, payment)
        try {
            windowManager.addView(view, params)
            currentView = view
        } catch (e: Exception) {
            Log.w(TAG, "Could not add overlay window", e)
            currentView = null
        }
    }

    private fun removeCurrentView(context: Context) {
        val view = currentView ?: return
        currentView = null
        val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as? WindowManager ?: return
        try {
            windowManager.removeViewImmediate(view)
        } catch (_: Exception) {
            // View was already detached.
        }
    }

    private fun buildOverlayCard(context: Context, payment: ParsedPayment): View {
        val outer = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(context, 14), dp(context, 8), dp(context, 14), dp(context, 8))
        }

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(context, 16), dp(context, 16), dp(context, 16), dp(context, 16))
            elevation = dp(context, 14).toFloat()
            background = GradientDrawable().apply {
                cornerRadius = dp(context, 18).toFloat()
                setColor(ContextCompat.getColor(context, R.color.fl_surface))
                setStroke(dp(context, 1), ContextCompat.getColor(context, R.color.fl_accent_strong))
            }
        }

        // Header
        val header = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        header.addView(
            TextView(context).apply {
                text = "Payment detected · ${payment.sourceApp}"
                textSize = 14f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(ContextCompat.getColor(context, R.color.fl_accent))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            },
        )
        header.addView(
            TextView(context).apply {
                text = "✕"
                textSize = 16f
                setPadding(dp(context, 10), dp(context, 4), dp(context, 4), dp(context, 4))
                setTextColor(ContextCompat.getColor(context, R.color.fl_content_muted))
                setOnClickListener { removeCurrentView(context) }
            },
        )
        card.addView(header)

        // Amount + Merchant inputs
        val inputsRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(context, 10), 0, dp(context, 8))
        }

        val amountInput = EditText(context).apply {
            setText(payment.amount)
            hint = "₹ Amount"
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(ContextCompat.getColor(context, R.color.fl_content))
            setHintTextColor(ContextCompat.getColor(context, R.color.fl_content_subtle))
            setPadding(dp(context, 12), dp(context, 10), dp(context, 12), dp(context, 10))
            background = inputBg(context)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 0.9f).apply {
                marginEnd = dp(context, 8)
            }
        }

        val merchantInput = EditText(context).apply {
            setText(payment.merchant)
            hint = "Merchant / Paid to"
            textSize = 15f
            setTextColor(ContextCompat.getColor(context, R.color.fl_content))
            setHintTextColor(ContextCompat.getColor(context, R.color.fl_content_subtle))
            setPadding(dp(context, 12), dp(context, 10), dp(context, 12), dp(context, 10))
            background = inputBg(context)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1.3f)
        }

        inputsRow.addView(amountInput)
        inputsRow.addView(merchantInput)
        card.addView(inputsRow)

        // Payment Method chips
        var selectedMethod = payment.paymentMethod.ifBlank { "upi" }
        val methods = listOf("upi" to "UPI", "card" to "Card", "bank_transfer" to "Bank", "cash" to "Cash", "other" to "Other")
        card.addView(sectionLabel(context, "Payment type"))
        card.addView(
            chipRow(context, methods, selectedMethod) { chosen ->
                selectedMethod = chosen
            },
        )

        // Category chips
        var selectedCategory = payment.categoryHint
        val categories = listOf(
            "food" to "Food",
            "groceries" to "Groceries",
            "transport" to "Transport",
            "shopping" to "Shopping",
            "utilities" to "Utilities",
            "health" to "Health",
            "entertainment" to "Entertainment",
            "" to "Other",
        )
        card.addView(sectionLabel(context, "Category"))
        card.addView(
            chipRow(context, categories, selectedCategory) { chosen ->
                selectedCategory = chosen
            },
        )

        // Action buttons
        val actions = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(context, 12), 0, 0)
        }

        actions.addView(
            Button(context).apply {
                text = "Dismiss"
                isAllCaps = false
                setTextColor(ContextCompat.getColor(context, R.color.fl_content_muted))
                background = chipBg(context, selected = false)
                layoutParams = LinearLayout.LayoutParams(0, dp(context, 42), 0.8f).apply {
                    marginEnd = dp(context, 8)
                }
                setOnClickListener { removeCurrentView(context) }
            },
        )

        actions.addView(
            Button(context).apply {
                text = "Add Expense"
                isAllCaps = false
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(ContextCompat.getColor(context, R.color.fl_accent_ink))
                background = GradientDrawable().apply {
                    cornerRadius = dp(context, 10).toFloat()
                    setColor(ContextCompat.getColor(context, R.color.fl_accent))
                }
                layoutParams = LinearLayout.LayoutParams(0, dp(context, 42), 1.4f)
                setOnClickListener {
                    val updated = payment.copy(
                        amount = amountInput.text.toString().trim().ifEmpty { payment.amount },
                        merchant = merchantInput.text.toString().trim(),
                        paymentMethod = selectedMethod,
                        categoryHint = selectedCategory,
                    )
                    PaymentCapturePreferences.savePendingPayment(context, updated)
                    val launchIntent = Intent(context, MainActivity::class.java).apply {
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_SINGLE_TOP or
                            Intent.FLAG_ACTIVITY_CLEAR_TOP
                        putExtra(
                            PaymentPopupDispatcher.EXTRA_PAYMENT_JSON,
                            PaymentCapturePreferences.toJson(updated),
                        )
                    }
                    removeCurrentView(context)
                    try {
                        context.startActivity(launchIntent)
                    } catch (e: Exception) {
                        Log.w(TAG, "Could not open MainActivity from overlay", e)
                    }
                }
            },
        )

        card.addView(actions)
        outer.addView(card)
        return outer
    }

    private fun sectionLabel(context: Context, label: String): TextView = TextView(context).apply {
        text = label
        textSize = 11f
        setTextColor(ContextCompat.getColor(context, R.color.fl_content_subtle))
        setPadding(0, dp(context, 6), 0, dp(context, 4))
    }

    private fun chipRow(
        context: Context,
        items: List<Pair<String, String>>,
        initialValue: String,
        onSelect: (String) -> Unit,
    ): HorizontalScrollView {
        val scroll = HorizontalScrollView(context).apply {
            isHorizontalScrollBarEnabled = false
        }
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
        }
        val chipViews = mutableListOf<Pair<String, TextView>>()

        fun renderSelection(active: String) {
            for ((value, chip) in chipViews) {
                val isSelected = value == active
                chip.background = chipBg(context, isSelected)
                chip.setTextColor(
                    ContextCompat.getColor(
                        context,
                        if (isSelected) R.color.fl_accent_ink else R.color.fl_content_muted,
                    ),
                )
            }
        }

        for ((value, label) in items) {
            val chip = TextView(context).apply {
                text = label
                textSize = 12f
                typeface = Typeface.DEFAULT_BOLD
                setPadding(dp(context, 12), dp(context, 6), dp(context, 12), dp(context, 6))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                ).apply { marginEnd = dp(context, 6) }
                setOnClickListener {
                    onSelect(value)
                    renderSelection(value)
                }
            }
            chipViews.add(value to chip)
            row.addView(chip)
        }

        renderSelection(initialValue)
        scroll.addView(row)
        return scroll
    }

    private fun inputBg(context: Context) = GradientDrawable().apply {
        cornerRadius = dp(context, 10).toFloat()
        setColor(ContextCompat.getColor(context, R.color.fl_surface_sunken))
        setStroke(dp(context, 1), ContextCompat.getColor(context, R.color.fl_line_strong))
    }

    private fun chipBg(context: Context, selected: Boolean) = GradientDrawable().apply {
        cornerRadius = dp(context, 99).toFloat()
        if (selected) {
            setColor(ContextCompat.getColor(context, R.color.fl_accent))
        } else {
            setColor(ContextCompat.getColor(context, R.color.fl_surface_raised))
            setStroke(dp(context, 1), ContextCompat.getColor(context, R.color.fl_line_strong))
        }
    }

    private fun dp(context: Context, value: Int): Int =
        (value * context.resources.displayMetrics.density).toInt()
}
