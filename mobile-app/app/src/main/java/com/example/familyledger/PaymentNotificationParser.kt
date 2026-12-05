package com.example.familyledger

import java.math.BigDecimal
import java.math.RoundingMode
import java.util.Locale

data class ParsedPayment(
    val amount: String,
    val amountPaise: Long,
    val merchant: String,
    val paymentMethod: String,
    val categoryHint: String,
    val sourceApp: String,
    val note: String,
)

/**
 * Pure parser for Indian UPI, card, and bank SMS payment notifications.
 * Kept free of Android framework types so it can be unit-tested on the JVM.
 */
object PaymentNotificationParser {

    private val KNOWN_PAYMENT_APPS = mapOf(
        "com.google.android.apps.nbu.paisa.user" to "GPay",
        "com.phonepe.app" to "PhonePe",
        "net.one97.paytm" to "Paytm",
        "in.org.npci.upiapp" to "BHIM",
        "in.amazon.mShop.android.shopping" to "Amazon Pay",
        "com.dreamplug.androidapp" to "CRED",
        "com.whatsapp" to "WhatsApp Pay",
        "com.mobikwik_new" to "MobiKwik",
        "com.freecharge.android" to "Freecharge",
        "com.csam.icici.bank.imobile" to "iMobile",
        "com.hdfcbank.hdfcbank" to "HDFC Bank",
        "com.sbi.lotusintouch" to "YONO SBI",
        "com.axis.mobile" to "Axis Mobile",
        "com.msf.kbank.mobile" to "Kotak",
    )

    private val SMS_APP_PACKAGES = setOf(
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging",
        "com.android.mms",
        "com.oneplus.mms",
        "com.truecaller",
    )

    private val IGNORE_KEYWORDS = listOf(
        "otp",
        "one time password",
        "verification code",
        "do not share",
        "pre-approved",
        "apply now",
        "win up to",
        "cashback up to",
        "loan offer",
        "failed",
        "declined",
        "unsuccessful",
        "pending request",
        "requested ₹",
        "requested rs",
        "requesting ₹",
        "requesting rs",
    )

    private val CREDIT_ONLY_KEYWORDS = listOf(
        "credited",
        "received",
        "deposited",
        "refund",
        "cashback",
    )

    private val DEBIT_KEYWORDS = listOf(
        "paid",
        "debited",
        "debit",
        "dr ",
        "dr.",
        "sent",
        "money sent",
        "spent",
        "payment of",
        "payment successful",
        "payment complete",
        "transferred",
        "transfer of",
        "trf to",
        "withdrawn",
        "charged",
        "purchase of",
        "txn of",
        "txn ",
        "upi/",
        "auto-pay",
        "autopay",
    )

    private val AMOUNT_REGEX = Regex(
        """(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""",
        RegexOption.IGNORE_CASE,
    )

    private val SUFFIX_CURRENCY_REGEX = Regex(
        """\b([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr)\b""",
        RegexOption.IGNORE_CASE,
    )

    private val DEBIT_AMOUNT_REGEX = Regex(
        """\b(?:debited\s+(?:by|for|with|of)|paid|spent|sent|transferred|withdrawn)\s+(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\b""",
        RegexOption.IGNORE_CASE,
    )

    private val MERCHANT_PATTERNS = listOf(
        Regex("""\b(?:paid|sent|transferred)\s+to\s+([A-Za-z0-9 &._'-]{2,50})""", RegexOption.IGNORE_CASE),
        Regex("""\b(?:to|at|towards|for)\s+([A-Za-z0-9 &._'-]{2,50})""", RegexOption.IGNORE_CASE),
        Regex("""\bvpa\s+([A-Za-z0-9._-]+@[A-Za-z0-9]+)""", RegexOption.IGNORE_CASE),
    )

    private val TRAILING_NOISE_REGEX = Regex(
        """\s+(?:via|using|through|from|on|ref|refno|utr|upi|with|for\s+a/c|a/c|avl|bal)\b.*$""",
        RegexOption.IGNORE_CASE,
    )

    private val CATEGORY_KEYWORDS: List<Pair<String, List<String>>> = listOf(
        "food" to listOf("swiggy", "zomato", "dominos", "pizza", "mcdonald", "kfc", "starbucks", "cafe", "coffee", "restaurant", "biryani", "bakery", "eats"),
        "groceries" to listOf("bigbasket", "blinkit", "zepto", "instamart", "dmart", "reliance fresh", "more supermarket", "grocer", "milk", "dairy", "vegetable"),
        "transport" to listOf("uber", "ola", "rapido", "metro", "irctc", "petrol", "diesel", "hpcl", "bpcl", "ioc", "shell", "fuel", "parking", "fastag", "toll"),
        "shopping" to listOf("amazon", "flipkart", "myntra", "ajio", "nykaa", "meesho", "decathlon", "tata cliq", "croma", "mall"),
        "utilities" to listOf("airtel", "jio", "vi ", "vodafone", "bsnl", "bescom", "electricity", "water", "gas", "broadband", "act fibernet", "recharge", "bill"),
        "health" to listOf("apollo", "pharmeasy", "1mg", "medplus", "netmeds", "pharmacy", "hospital", "clinic", "doctor", "diagnostic"),
        "entertainment" to listOf("netflix", "spotify", "bookmyshow", "pvr", "inox", "hotstar", "prime video", "youtube", "steam", "playstation"),
    )

    fun parse(packageName: String, title: String?, text: String?): ParsedPayment? {
        val combined = listOfNotNull(title?.trim(), text?.trim())
            .filter { it.isNotEmpty() }
            .joinToString(" · ")
        if (combined.isBlank()) return null

        val isKnownPaymentApp = KNOWN_PAYMENT_APPS.containsKey(packageName)
        val isSmsApp = SMS_APP_PACKAGES.contains(packageName)
        val lower = combined.lowercase(Locale.ROOT)

        if (IGNORE_KEYWORDS.any { lower.contains(it) }) return null

        val hasDebit = DEBIT_KEYWORDS.any { lower.contains(it) }
        val hasCredit = CREDIT_ONLY_KEYWORDS.any { lower.contains(it) }
        if (hasCredit && !hasDebit) return null
        val looksLikeAppTransfer = isKnownPaymentApp && (lower.contains(" to ") || lower.contains("towards "))
        if (!hasDebit && !looksLikeAppTransfer) return null

        val amountMatch = AMOUNT_REGEX.find(combined)
            ?: SUFFIX_CURRENCY_REGEX.find(combined)
            ?: DEBIT_AMOUNT_REGEX.find(combined)
            ?: return null
        val rawAmount = amountMatch.groupValues[1].replace(",", "")
        val decimal = rawAmount.toBigDecimalOrNull() ?: return null
        if (decimal <= BigDecimal.ZERO) return null

        val paise = decimal.multiply(BigDecimal(100))
            .setScale(0, RoundingMode.HALF_UP)
            .toLong()
        if (paise <= 0L) return null

        val formattedAmount = if (paise % 100L == 0L) {
            (paise / 100L).toString()
        } else {
            decimal.setScale(2, RoundingMode.HALF_UP).toPlainString()
        }

        val merchant = extractMerchant(combined, title)
        val paymentMethod = inferPaymentMethod(packageName, lower)
        val categoryHint = inferCategoryHint(merchant, lower)
        val sourceApp = KNOWN_PAYMENT_APPS[packageName] ?: if (isSmsApp) "Bank SMS" else "Payment"

        return ParsedPayment(
            amount = formattedAmount,
            amountPaise = paise,
            merchant = merchant,
            paymentMethod = paymentMethod,
            categoryHint = categoryHint,
            sourceApp = sourceApp,
            note = combined.take(140),
        )
    }

    private fun extractMerchant(combined: String, title: String?): String {
        for (pattern in MERCHANT_PATTERNS) {
            val match = pattern.find(combined) ?: continue
            val candidate = cleanMerchant(match.groupValues[1])
            if (candidate.isNotBlank() && !isGenericToken(candidate)) {
                return candidate
            }
        }
        // Fallback: some UPI apps put the merchant name directly in the notification title.
        val cleanTitle = cleanMerchant(title.orEmpty())
        if (cleanTitle.isNotBlank() &&
            !AMOUNT_REGEX.containsMatchIn(cleanTitle) &&
            !isGenericToken(cleanTitle)
        ) {
            return cleanTitle
        }
        return ""
    }

    private fun cleanMerchant(raw: String): String {
        return raw
            .replace(TRAILING_NOISE_REGEX, "")
            .trim()
            .trimEnd('.', ',', ':', '-', '·')
            .take(80)
    }

    private fun isGenericToken(value: String): Boolean {
        val lower = value.lowercase(Locale.ROOT)
        return lower in setOf(
            "you",
            "your",
            "upi",
            "gpay",
            "google pay",
            "phonepe",
            "paytm",
            "bhim",
            "bank",
            "payment",
            "paid",
            "success",
            "successful",
            "via",
            "using",
            "from",
            "with",
        )
    }

    private fun inferPaymentMethod(packageName: String, lower: String): String {
        return when {
            lower.contains("credit card") ||
                lower.contains("debit card") ||
                lower.contains("card ") ||
                lower.contains(" card") ||
                lower.contains("visa") ||
                lower.contains("mastercard") ||
                lower.contains("rupay") ||
                lower.contains(" pos ") -> "card"

            lower.contains("upi") ||
                lower.contains("vpa") ||
                lower.contains("@ok") ||
                lower.contains("@ybl") ||
                lower.contains("@paytm") ||
                lower.contains("@ibl") ||
                lower.contains("@axl") ||
                KNOWN_PAYMENT_APPS.containsKey(packageName) -> "upi"

            lower.contains("neft") ||
                lower.contains("imps") ||
                lower.contains("rtgs") ||
                lower.contains("netbanking") ||
                lower.contains("a/c") -> "bank_transfer"

            else -> "upi"
        }
    }

    private fun inferCategoryHint(merchant: String, lowerText: String): String {
        val haystack = "${merchant.lowercase(Locale.ROOT)} $lowerText"
        for ((category, keywords) in CATEGORY_KEYWORDS) {
            if (keywords.any { haystack.contains(it) }) {
                return category
            }
        }
        return ""
    }
}
