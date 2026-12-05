package com.example.familyledger

import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import com.google.android.material.button.MaterialButton

/**
 * Native Android setup screen for automatic payment popup permissions.
 *
 * Works independently of the WebView cache and includes direct shortcuts for
 * Android 13+ / Oppo ColorOS "Allow restricted settings", Notification Access,
 * Display Over Other Apps, and Alert Notifications.
 */
class PaymentSetupActivity : AppCompatActivity() {

    private lateinit var notificationPermissionLauncher: ActivityResultLauncher<String>
    private lateinit var notifAccessBadge: TextView
    private lateinit var overlayBadge: TextView
    private lateinit var postNotifBadge: TextView
    private lateinit var diagnosticLogView: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        notificationPermissionLauncher = registerForActivityResult(
            ActivityResultContracts.RequestPermission(),
        ) {
            refreshBadges()
        }

        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(buildUi())
        refreshBadges()
    }

    override fun onResume() {
        super.onResume()
        refreshBadges()
    }

    private fun refreshBadges() {
        val hasNotifAccess = NotificationManagerCompat
            .getEnabledListenerPackages(this)
            .contains(packageName)
        val hasOverlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M ||
            Settings.canDrawOverlays(this)
        val hasPostNotif = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED

        updateBadge(notifAccessBadge, hasNotifAccess)
        updateBadge(overlayBadge, hasOverlay)
        updateBadge(postNotifBadge, hasPostNotif)

        val logs = PaymentCapturePreferences.getDiagnosticLog(this)
        diagnosticLogView.text = if (logs.isBlank()) {
            "No notifications seen yet. Make a ₹1 UPI payment or receive a bank SMS after granting Notification Access."
        } else {
            logs
        }
    }

    private fun updateBadge(badge: TextView, granted: Boolean) {
        badge.text = if (granted) "GRANTED" else "NEEDED"
        badge.setTextColor(
            ContextCompat.getColor(
                this,
                if (granted) R.color.fl_accent_ink else R.color.fl_canvas,
            ),
        )
        badge.background = GradientDrawable().apply {
            cornerRadius = dp(99).toFloat()
            setColor(
                ContextCompat.getColor(
                    this@PaymentSetupActivity,
                    if (granted) R.color.fl_accent else R.color.fl_warning,
                ),
            )
        }
    }

    private fun buildUi(): ScrollView {
        val scroll = ScrollView(this).apply {
            setBackgroundColor(ContextCompat.getColor(context, R.color.fl_canvas))
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(24), dp(20), dp(28))
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.updatePadding(
                left = dp(20) + bars.left,
                top = dp(24) + bars.top,
                right = dp(20) + bars.right,
                bottom = dp(28) + bars.bottom,
            )
            WindowInsetsCompat.CONSUMED
        }

        root.addView(
            TextView(this).apply {
                text = "Auto Expense Popup Setup"
                textSize = 22f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(ContextCompat.getColor(context, R.color.fl_content))
            },
        )

        root.addView(
            TextView(this).apply {
                text = "Grant these permissions so FamilyLedger pops up with amount, merchant, payment type & category whenever you pay."
                textSize = 14f
                setTextColor(ContextCompat.getColor(context, R.color.fl_content_muted))
                setPadding(0, dp(6), 0, dp(16))
            },
        )

        // Step 1: App Info / Restricted settings (crucial for Oppo / ColorOS / Android 13+)
        root.addView(
            buildStepCard(
                title = "1. Oppo / Android 13+ Restricted Settings",
                description = "If Notification Access is greyed out or blocked: open App Info -> tap ⋮ (top right) -> Allow restricted settings. On Oppo/ColorOS also allow Background activity & Auto-launch.",
                badgeView = null,
                buttonLabel = "Open App Info",
            ) {
                openAppInfo()
            },
        )

        // Step 2: Notification Access
        notifAccessBadge = createBadgeView()
        root.addView(
            buildStepCard(
                title = "2. Notification Access (Required)",
                description = "Reads UPI app & bank SMS payment alerts in the background.",
                badgeView = notifAccessBadge,
                buttonLabel = "Enable Notification Access",
            ) {
                openNotificationAccess()
            },
        )

        // Step 3: Display Over Other Apps
        overlayBadge = createBadgeView()
        root.addView(
            buildStepCard(
                title = "3. Display Over Other Apps (Required for popup)",
                description = "Allows the Add Expense popup to open immediately over GPay, PhonePe, Paytm, etc.",
                badgeView = overlayBadge,
                buttonLabel = "Allow Display Over Apps",
            ) {
                openOverlayPermission()
            },
        )

        // Step 4: Alert Notifications
        postNotifBadge = createBadgeView()
        root.addView(
            buildStepCard(
                title = "4. Alert Notifications (Fallback)",
                description = "Shows a tap-to-add heads-up alert if your phone blocks background popups.",
                badgeView = postNotifBadge,
                buttonLabel = "Allow Notifications",
            ) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            },
        )

        // Test popup button
        root.addView(
            MaterialButton(this).apply {
                text = "Test Floating Overlay Popup"
                isAllCaps = false
                setTextColor(ContextCompat.getColor(context, R.color.fl_accent_ink))
                setBackgroundColor(ContextCompat.getColor(context, R.color.fl_accent))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                ).apply { topMargin = dp(8) }
                setOnClickListener {
                    val sample = ParsedPayment(
                        amount = "249",
                        amountPaise = 24_900L,
                        merchant = "Swiggy",
                        paymentMethod = "upi",
                        categoryHint = "food",
                        sourceApp = "Test Payment",
                        note = "Paid ₹249 to Swiggy via UPI",
                    )
                    if (PaymentOverlayManager.show(this@PaymentSetupActivity, sample)) {
                        PaymentCapturePreferences.markSetupPrompted(this@PaymentSetupActivity)
                    } else {
                        PaymentCapturePreferences.markSetupPrompted(this@PaymentSetupActivity)
                        PaymentPopupDispatcher.dispatch(
                            context = this@PaymentSetupActivity,
                            payment = sample,
                            forceImmediateLaunch = true,
                        )
                        finish()
                    }
                }
            },
        )

        // Diagnostic log card
        diagnosticLogView = TextView(this).apply {
            textSize = 12f
            setTextColor(ContextCompat.getColor(context, R.color.fl_content_muted))
            setPadding(dp(12), dp(10), dp(12), dp(10))
            background = GradientDrawable().apply {
                cornerRadius = dp(10).toFloat()
                setColor(ContextCompat.getColor(this@PaymentSetupActivity, R.color.fl_surface_sunken))
                setStroke(dp(1), ContextCompat.getColor(this@PaymentSetupActivity, R.color.fl_line_strong))
            }
        }
        root.addView(
            TextView(this).apply {
                text = "Recent Notification Log"
                textSize = 13f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(ContextCompat.getColor(context, R.color.fl_content))
                setPadding(0, dp(16), 0, dp(6))
            },
        )
        root.addView(diagnosticLogView)

        // Continue to app button
        root.addView(
            MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = "Continue to FamilyLedger"
                isAllCaps = false
                setTextColor(ContextCompat.getColor(context, R.color.fl_content))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                ).apply { topMargin = dp(8) }
                setOnClickListener {
                    PaymentCapturePreferences.markSetupPrompted(this@PaymentSetupActivity)
                    finish()
                }
            },
        )

        scroll.addView(root)
        return scroll
    }

    private fun createBadgeView(): TextView = TextView(this).apply {
        textSize = 11f
        typeface = Typeface.DEFAULT_BOLD
        setPadding(dp(8), dp(3), dp(8), dp(3))
    }

    private fun buildStepCard(
        title: String,
        description: String,
        badgeView: TextView?,
        buttonLabel: String,
        onClick: () -> Unit,
    ): LinearLayout {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(14), dp(14), dp(14))
            background = GradientDrawable().apply {
                cornerRadius = dp(12).toFloat()
                setColor(ContextCompat.getColor(this@PaymentSetupActivity, R.color.fl_surface))
                setStroke(dp(1), ContextCompat.getColor(this@PaymentSetupActivity, R.color.fl_line_strong))
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(12) }
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        header.addView(
            TextView(this).apply {
                text = title
                textSize = 15f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(ContextCompat.getColor(context, R.color.fl_content))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            },
        )

        if (badgeView != null) {
            header.addView(badgeView)
        }

        card.addView(header)

        card.addView(
            TextView(this).apply {
                text = description
                textSize = 13f
                setTextColor(ContextCompat.getColor(context, R.color.fl_content_muted))
                setPadding(0, dp(6), 0, dp(10))
            },
        )

        card.addView(
            MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = buttonLabel
                isAllCaps = false
                setTextColor(ContextCompat.getColor(context, R.color.fl_accent))
                setOnClickListener { onClick() }
            },
        )

        return card
    }

    private fun openAppInfo() {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:$packageName")
        }
        startActivity(intent)
    }

    private fun openNotificationAccess() {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).apply {
                putExtra(
                    Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                    ComponentName(this@PaymentSetupActivity, PaymentNotificationListenerService::class.java).flattenToString(),
                )
            }
        } else {
            Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        }
        try {
            startActivity(intent)
        } catch (_: Exception) {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
    }

    private fun openOverlayPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:$packageName"),
        )
        try {
            startActivity(intent)
        } catch (_: Exception) {
            startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION))
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
