import { AlertTriangle, CheckCircle2, CreditCard, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { formatAudCents } from '../shared/timezone';
import type { BookingSummary } from '../shared/types';

interface StripeTestCheckoutViewProps {
  sessionId: string;
  bookingRef: string;
  onCompleted: (booking: BookingSummary) => void;
  onBackToBooking: () => void;
}

export function StripeTestCheckoutView({
  sessionId,
  bookingRef,
  onCompleted,
  onBackToBooking,
}: StripeTestCheckoutViewProps) {
  const [booking, setBooking] = useState<BookingSummary | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingRef) return;
    api
      .getBookingByReference(bookingRef)
      .then((res) => setBooking(res.booking))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load booking'));
  }, [bookingRef]);

  async function triggerOutcome(outcome: 'SUCCEEDED' | 'FAILED') {
    setProcessing(true);
    setError(null);
    setFailedMessage(null);
    try {
      const res = await api.completeTestCheckout(sessionId, outcome);
      const refreshed = await api.getBookingByReference(bookingRef);
      setBooking(refreshed.booking);
      if (outcome === 'SUCCEEDED') {
        onCompleted(refreshed.booking);
      } else {
        setFailedMessage(
          `Webhook recorded ${res.outcome}. Booking remains unconfirmed (${refreshed.booking.bookingStatus} / ${refreshed.booking.paymentStatus}).`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Webhook simulation failed');
    } finally {
      setProcessing(false);
    }
  }

  return (
    <main id="main-content" className="max-w-xl mx-auto px-5 sm:px-6 py-12 space-y-6">
      <div className="bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3 pb-4 border-b border-[#DCE5DF]">
          <CreditCard className="w-6 h-6 text-[#147B79] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-mono text-amber-800">
              Stripe Test-Mode Adapter (STRIPE_SECRET_KEY unset)
            </p>
            <h1 className="text-xl font-semibold text-[#142F38] mt-0.5">
              Simulated Stripe Checkout Session
            </h1>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            This sandbox view dispatches a cryptographically signed test webhook to{' '}
            <code className="font-mono">/api/webhooks/stripe</code> so you can verify payment
            confirmation, Work Order creation, and failed-payment handling without live Stripe keys.
          </span>
        </div>

        {booking && (
          <div className="space-y-2 text-sm border border-[#DCE5DF] rounded-[3px] p-4 bg-[#F5F3EE]">
            <div className="flex justify-between">
              <span className="text-[#4A6067]">Booking Reference</span>
              <span className="font-mono font-semibold text-[#142F38]">{booking.bookingReference}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4A6067]">Service</span>
              <span className="font-medium text-right text-[#142F38]">{booking.serviceName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#4A6067]">Amount Due (AUD inc. GST)</span>
              <span className="font-mono font-bold text-[#142F38]">
                {formatAudCents(booking.totalCents)}
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
            {error}
          </div>
        )}
        {failedMessage && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
            {failedMessage}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            disabled={processing}
            onClick={() => triggerOutcome('SUCCEEDED')}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            Simulate Paid (Test Card)
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => triggerOutcome('FAILED')}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] text-sm font-semibold text-red-800 bg-white border border-red-300 hover:bg-red-50 rounded-lg cursor-pointer disabled:opacity-50"
          >
            <XCircle className="w-4 h-4" />
            Simulate Payment Failed
          </button>
        </div>

        <button
          type="button"
          onClick={onBackToBooking}
          className="text-xs font-bold text-[#135B60] hover:underline cursor-pointer"
        >
          Return to ProInspect Bookings
        </button>
      </div>
    </main>
  );
}
