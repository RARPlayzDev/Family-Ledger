package com.example.familyledger

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class PaymentNotificationParserTest {

    @Test
    fun parsesGPayUpiPayment() {
        val result = PaymentNotificationParser.parse(
            packageName = "com.google.android.apps.nbu.paisa.user",
            title = "Paid ₹249 to Swiggy",
            text = "Sent via UPI from HDFC Bank",
        )
        assertNotNull(result)
        assertEquals("249", result!!.amount)
        assertEquals(24_900L, result.amountPaise)
        assertEquals("Swiggy", result.merchant)
        assertEquals("upi", result.paymentMethod)
        assertEquals("food", result.categoryHint)
        assertEquals("GPay", result.sourceApp)
    }

    @Test
    fun parsesBankCardSms() {
        val result = PaymentNotificationParser.parse(
            packageName = "com.google.android.apps.messaging",
            title = "HDFC Bank",
            text = "Rs. 1,499.50 debited on Credit Card XX1234 at Amazon on 05-Dec",
        )
        assertNotNull(result)
        assertEquals("1499.50", result!!.amount)
        assertEquals("Amazon", result.merchant)
        assertEquals("card", result.paymentMethod)
        assertEquals("shopping", result.categoryHint)
        assertEquals("Bank SMS", result.sourceApp)
    }

    @Test
    fun parsesSbiUpiSmsWithoutCurrencySymbol() {
        val result = PaymentNotificationParser.parse(
            packageName = "com.google.android.apps.messaging",
            title = "JX-SBIUPI",
            text = "Dear UPI user A/C X1234 debited by 150.0 on date 05Dec26 trf to SWIGGY Refno 123456",
        )
        assertNotNull(result)
        assertEquals("150", result!!.amount)
        assertEquals("SWIGGY", result.merchant)
        assertEquals("upi", result.paymentMethod)
        assertEquals("food", result.categoryHint)
        assertEquals("Bank SMS", result.sourceApp)
    }

    @Test
    fun ignoresOtpAndCreditMessages() {
        assertNull(
            PaymentNotificationParser.parse(
                packageName = "com.google.android.apps.messaging",
                title = "HDFC Bank",
                text = "OTP for Rs. 500 transaction is 123456. Do not share.",
            ),
        )
        assertNull(
            PaymentNotificationParser.parse(
                packageName = "com.phonepe.app",
                title = "Money Received",
                text = "₹500 credited to your bank account from Rahul",
            ),
        )
    }
}
