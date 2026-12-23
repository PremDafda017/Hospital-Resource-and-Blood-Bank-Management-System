import React, { useEffect, useState } from "react";
import { FaCreditCard, FaSpinner, FaCircleXmark } from "react-icons/fa6";
import { apiFetch } from "../../utils/apiConfig";

const FONT = "'Inter','Segoe UI',system-ui,sans-serif";
const RED = "#1769AA";
const SLATE = "#64748B";
const WHITE = "#FFFFFF";

function RazorpayPayment({
  amount,
  currency = "INR",
  name = "HemoCare",
  description = "Healthcare Service Payment",
  relatedEntityType = "BloodRequest",
  relatedEntityId = "",
  prefill = {},
  onSuccess,
  onFailure,
  disabled = false,
}) {
  const [loading, setLoading] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadScript = () => {
      if (document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')) {
        setScriptLoaded(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => setScriptLoaded(true);
      script.onerror = () => setError("Failed to load payment gateway");
      document.body.appendChild(script);
    };
    loadScript();
  }, []);

  const verifyWithBackend = async (payload) => {
    const verifyRes = await apiFetch("/api/payment/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const verifyData = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || !verifyData.signatureIsValid) {
      throw new Error(verifyData.message || "Cryptographic payment verification failed.");
    }
    return payload;
  };

  const handlePayment = async () => {
    setLoading(true);
    setError("");

    try {
      // Step 1: Always create authoritative order server-side
      const orderRes = await apiFetch("/api/payment/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          currency,
          relatedEntityType,
          relatedEntityId,
          receipt: `hc_${Date.now()}`,
        }),
      });
      const order = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok || !order.id) {
        throw new Error(order.message || "Unable to create server-side payment order.");
      }

      // Non-production server-authorized test stub verification path
      if (order.provider === "test_stub") {
        const verified = await verifyWithBackend({
          razorpay_order_id: order.id,
          razorpay_payment_id: `pay_test_${Date.now()}`,
          razorpay_signature: "test_verified_signature",
        });
        setLoading(false);
        if (onSuccess) onSuccess(verified);
        return;
      }

      const razorpayKey = process.env.REACT_APP_RAZORPAY_KEY_ID || "";
      if (!razorpayKey || razorpayKey.includes("YOUR_KEY") || razorpayKey === "rzp_test_demo_key") {
        throw new Error("Payment checkout key is not configured for this environment.");
      }

      if (!scriptLoaded || typeof window.Razorpay !== "function") {
        throw new Error("Payment gateway script is still loading. Please try again.");
      }

      const options = {
        key: razorpayKey,
        amount: order.amount || amount * 100,
        currency: order.currency || currency,
        name,
        description,
        order_id: order.id,
        handler: async (response) => {
          try {
            const verified = await verifyWithBackend({
              razorpay_order_id: response.razorpay_order_id || order.id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setLoading(false);
            if (onSuccess) onSuccess(verified);
          } catch (verifyErr) {
            setLoading(false);
            setError(verifyErr.message);
            if (onFailure) onFailure({ message: verifyErr.message });
          }
        },
        prefill: {
          name: prefill.name || "",
          email: prefill.email || "",
          contact: prefill.contact || "",
        },
        notes: { address: prefill.address || "" },
        theme: { color: RED },
        modal: {
          ondismiss: () => {
            setLoading(false);
            if (onFailure) onFailure({ message: "Payment cancelled by user" });
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (response) => {
        setLoading(false);
        const errorMessage = response.error?.description || "Payment failed";
        setError(errorMessage);
        if (onFailure) onFailure({ message: errorMessage, ...response.error });
      });
      rzp.open();
    } catch (err) {
      setLoading(false);
      setError(err.message || "Failed to initiate payment.");
      if (onFailure) onFailure({ message: err.message });
    }
  };

  return (
    <div style={{ fontFamily: FONT }}>
      {error && (
        <div
          role="alert"
          style={{
            padding: "12px 16px",
            borderRadius: "8px",
            background: "#FFF1F2",
            border: "1px solid #FECDD3",
            color: "#991B1B",
            fontSize: "0.9rem",
            marginBottom: "16px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <FaCircleXmark />
          <span>{error}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handlePayment}
        disabled={disabled || loading}
        style={{
          width: "100%",
          padding: "16px 24px",
          borderRadius: "10px",
          background: disabled || loading ? SLATE : RED,
          color: WHITE,
          border: "none",
          fontSize: "1rem",
          fontWeight: 600,
          cursor: disabled || loading ? "not-allowed" : "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "10px",
          transition: "all 0.2s",
          opacity: disabled || loading ? 0.6 : 1,
        }}
      >
        {loading ? (
          <>
            <FaSpinner style={{ animation: "spin 1s linear infinite" }} />
            Verifying Payment...
          </>
        ) : (
          <>
            <FaCreditCard />
            Pay ₹{amount}
          </>
        )}
      </button>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default RazorpayPayment;
