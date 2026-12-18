import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import env from '../../../utils/config/env';
import usePublicTenantBranding from '../../../utils/tenantResolver/usePublicTenantBranding';
import {
  Barcode,
  ColLeft,
  ColRight,
  CondolenceSlider,
  DateDisplay,
  DateLabel,
  DateValue,
  FacilityInfo,
  formatHeaderDate,
  GreetingBlock,
  GreetingWelcome,
  HdrAdm,
  HdrFacLine,
  HdrIcoMail,
  HdrIcoPhone,
  HdrIcoPin,
  HeaderMain,
  HeaderWrapper,
  SectionLabel,
  VerificationBlock,
} from '../register/deceasedSheetHeader';
import './PublicDeceasedPaymentPage.css';

const publicPaymentApi = axios.create({
  baseURL: env.FULL_API_URL,
  timeout: env.API_TIMEOUT,
});

const formatKes = (value) => `KES ${Math.max(0, Number(value) || 0).toLocaleString('en-KE', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})}`;

const PublicDeceasedPaymentPage = () => {
  const { slug, token } = useParams();
  const branding = usePublicTenantBranding(slug);
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [payerName, setPayerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [requestResult, setRequestResult] = useState(null);
  const [paymentState, setPaymentState] = useState('idle');
  const [requestError, setRequestError] = useState('');
  const [pollCount, setPollCount] = useState(0);
  const checkoutRequestId = requestResult?.CheckoutRequestID || requestResult?.checkoutRequestID || '';
  const dueAmount = Math.floor(Number(payment?.balance) || 0);
  const facilityName = branding.name || String(slug || '')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Funeral Home';
  const branchName = branding.branchName?.trim().toLowerCase() === facilityName.trim().toLowerCase()
    ? ''
    : branding.branchName;

  const loadPayment = useCallback(async () => {
    try {
      const response = await publicPaymentApi.get(`/public/payments/${encodeURIComponent(token)}`, {
        headers: { 'x-tenant-slug': slug },
      });
      if (!response.data?.success || !response.data?.data) {
        throw new Error(response.data?.message || 'Payment details are unavailable.');
      }
      setPayment(response.data.data);
      setAmount((current) => current || String(Math.floor(Number(response.data.data.balance) || 0)));
      setPageError('');
    } catch (error) {
      console.error('Could not load public deceased payment:', error);
      setPageError(error.response?.data?.message || error.message || 'Could not load payment details.');
    } finally {
      setLoading(false);
    }
  }, [slug, token]);

  useEffect(() => {
    loadPayment();
  }, [loadPayment]);

  useEffect(() => {
    if (paymentState !== 'paid') return undefined;
    const refreshOnce = window.setTimeout(loadPayment, 800);
    const refreshAgain = window.setTimeout(loadPayment, 2500);
    return () => {
      window.clearTimeout(refreshOnce);
      window.clearTimeout(refreshAgain);
    };
  }, [loadPayment, paymentState]);

  useEffect(() => {
    if (paymentState !== 'pending' || !checkoutRequestId) return undefined;
    let active = true;
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      if (active) setPollCount(attempts);
      try {
        const response = await publicPaymentApi.get(`/mpesa/payment-status/${encodeURIComponent(checkoutRequestId)}`);
        if (!active) return;
        const status = String(response.data?.status || 'pending').toLowerCase();
        setRequestResult((current) => ({ ...current, ...response.data }));
        if (status === 'paid' || status === 'failed') {
          setPaymentState(status);
          if (status === 'paid') await loadPayment();
          clearInterval(timer);
          return;
        }
      } catch (error) {
        console.error('Could not check M-Pesa payment status:', error);
      }
      if (active && attempts >= 75) setPaymentState('delayed');
    }, 4000);
    const firstCheck = async () => {
      try {
        const response = await publicPaymentApi.get(`/mpesa/payment-status/${encodeURIComponent(checkoutRequestId)}`);
        if (!active) return;
        const status = String(response.data?.status || 'pending').toLowerCase();
        setRequestResult((current) => ({ ...current, ...response.data }));
        if (status === 'paid' || status === 'failed') {
          setPaymentState(status);
          if (status === 'paid') await loadPayment();
          clearInterval(timer);
        }
      } catch (error) {
        console.error('Could not check M-Pesa payment status:', error);
      }
    };
    firstCheck();
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [checkoutRequestId, loadPayment, paymentState]);

  const startPayment = async (event) => {
    event.preventDefault();
    setRequestError('');
    const amountValue = Number(amount);
    if (!payerName.trim()) {
      setRequestError('Enter the payer’s name.');
      return;
    }
    if (!/^(?:\+?254|0)[17]\d{8}$/.test(phoneNumber.replace(/[^\d+]/g, ''))) {
      setRequestError('Enter a valid Kenyan M-Pesa phone number.');
      return;
    }
    if (!Number.isSafeInteger(amountValue) || amountValue < 1 || amountValue > dueAmount) {
      setRequestError(`Enter a whole KES amount between 1 and ${dueAmount.toLocaleString('en-KE')}.`);
      return;
    }

    setPaymentState('starting');
    setRequestResult(null);
    setPollCount(0);
    try {
      const cleanPhone = phoneNumber.replace(/[^\d+]/g, '');
      const normalizedPhone = cleanPhone.startsWith('+')
        ? cleanPhone.slice(1)
        : cleanPhone.startsWith('0') ? `254${cleanPhone.slice(1)}` : cleanPhone;
      const response = await publicPaymentApi.post(
        `/public/payments/${encodeURIComponent(token)}/stkpush`,
        { amount: String(amountValue), phoneNumber: normalizedPhone, payerName: payerName.trim() },
        { headers: { 'x-tenant-slug': slug } },
      );
      if (response.data?.ResponseCode && response.data.ResponseCode !== '0') {
        throw new Error(response.data.ResponseDescription || response.data.CustomerMessage || 'M-Pesa did not accept the request.');
      }
      const result = response.data || {};
      setRequestResult(result);
      setPaymentState(result.CheckoutRequestID || result.checkoutRequestID ? 'pending' : 'delayed');
    } catch (error) {
      console.error('Could not start public M-Pesa payment:', error);
      setRequestError(error.response?.data?.message || error.response?.data?.error || error.message || 'Could not send the M-Pesa request.');
      setPaymentState('idle');
    }
  };

  const retry = () => {
    setRequestResult(null);
    setRequestError('');
    setPaymentState('idle');
    setPollCount(0);
  };

  return (
    <main className="public-payment-page">
      <div className="public-payment-sheet">
        <HeaderWrapper>
          <HeaderMain>
            <ColLeft>
              <GreetingBlock>
                <GreetingWelcome>
                  {facilityName}{branchName ? ` · ${branchName}` : ''}
                </GreetingWelcome>
                <CondolenceSlider />
              </GreetingBlock>
              <FacilityInfo>
                <SectionLabel>Facility</SectionLabel>
                <HdrFacLine><HdrIcoPhone />{branding.phone || '—'}</HdrFacLine>
                <HdrFacLine><HdrIcoMail />{branding.email || '—'}</HdrFacLine>
                <HdrFacLine><HdrIcoPin />{branding.location || '—'}</HdrFacLine>
              </FacilityInfo>
            </ColLeft>
            <ColRight>
              <DateDisplay>
                <DateLabel>Date of Admission</DateLabel>
                <DateValue>{formatHeaderDate(payment?.admissionDate)}</DateValue>
              </DateDisplay>
              <VerificationBlock>
                <DateLabel>Admission No.</DateLabel>
                <HdrAdm>{payment?.admissionNumber || 'AWAITING-ID'}</HdrAdm>
                <Barcode value={payment?.admissionNumber || ''} />
              </VerificationBlock>
            </ColRight>
          </HeaderMain>
        </HeaderWrapper>

        <section className="public-payment-card">
          {loading ? (
            <div className="public-payment-message" role="status">Loading payment details…</div>
          ) : !payment ? (
            <div className="public-payment-message public-payment-error" role="alert">
              <h2>Payment link unavailable</h2>
              <p>{pageError || 'Payment details could not be found.'}</p>
              <p className="public-payment-muted">Contact the funeral home to request a current payment link.</p>
            </div>
          ) : (
            <>
              {pageError && <p className="public-payment-refresh-error" role="alert">{pageError}</p>}
              <div className="public-payment-case">
                <span>Payment for</span>
                <h2>{payment.deceasedName}</h2>
                <p className="public-payment-case-note">Payment is applied to this deceased record after M-Pesa confirms it.</p>
              </div>

              <section className="public-payment-summary" aria-label="Account balance">
                <div><span>Total billed</span><strong>{formatKes(payment.billed)}</strong></div>
                <div><span>Paid</span><strong>{formatKes(payment.paid)}</strong></div>
                <div className="public-payment-balance"><span>Balance due</span><strong>{formatKes(payment.balance)}</strong></div>
              </section>

              {payment.items?.length > 0 && (
                <section className="public-payment-items">
                  <h2>Services on this account</h2>
                  {payment.items.map((item, index) => (
                    <div className="public-payment-item" key={`${item.description}-${index}`}>
                      <span>{item.description}</span><strong>{formatKes(item.amount)}</strong>
                    </div>
                  ))}
                </section>
              )}

              {paymentState === 'pending' || paymentState === 'delayed' || paymentState === 'paid' || paymentState === 'failed' ? (
                <section className={`public-payment-status is-${paymentState}`} role={paymentState === 'delayed' ? 'alert' : 'status'} aria-live="polite">
                  <h2>{paymentState === 'paid'
                    ? 'Payment received'
                    : paymentState === 'failed' ? 'Payment was not completed'
                      : paymentState === 'delayed' ? 'Confirmation is taking longer' : 'Approve the request on your phone'}</h2>
                  <p>{paymentState === 'paid'
                    ? 'M-Pesa confirmed your payment. The account balance above is refreshing.'
                    : paymentState === 'failed'
                      ? (requestResult?.resultDescription || requestResult?.ResultDesc || 'M-Pesa did not confirm the payment. No payment was recorded.')
                      : paymentState === 'delayed'
                      ? 'Do not send another request until you have checked the payer’s M-Pesa messages.'
                      : `An M-Pesa prompt was sent to ${phoneNumber}. Enter your M-Pesa PIN to approve it. (${pollCount}/75)`}</p>
                  {paymentState === 'paid' && requestResult?.receipt && <strong>M-Pesa code: {requestResult.receipt}</strong>}
                  {paymentState === 'failed' && <button type="button" className="public-payment-button" onClick={retry}>Try again</button>}
                </section>
              ) : payment.balance <= 0 ? (
                <section className="public-payment-status is-paid" role="status">
                  <h2>No balance due</h2>
                  <p>This account is fully paid.</p>
                </section>
              ) : dueAmount < 1 ? (
                <section className="public-payment-status is-delayed" role="status">
                  <h2>Contact the funeral home</h2>
                  <p>The remaining balance is below the minimum whole-KES M-Pesa payment amount.</p>
                </section>
              ) : (
                <form className="public-payment-form" onSubmit={startPayment}>
                  <h2>Pay with M-Pesa</h2>
                  <label>
                    <span>Payer name</span>
                    <input value={payerName} onChange={(event) => setPayerName(event.target.value)} autoComplete="name" required />
                  </label>
                  <label>
                    <span>M-Pesa phone number</span>
                    <input type="tel" inputMode="tel" placeholder="0712 345 678" value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} autoComplete="tel" required />
                  </label>
                  <label>
                    <span>Amount (KES)</span>
                    <input type="number" min="1" max={dueAmount} step="1" value={amount} onChange={(event) => setAmount(event.target.value)} required />
                  </label>
                  {requestError && <p className="public-payment-form-error" role="alert">{requestError}</p>}
                  <button type="submit" className="public-payment-button" disabled={paymentState === 'starting'}>
                    {paymentState === 'starting' ? 'Sending request…' : `Request M-Pesa · ${formatKes(amount || dueAmount)}`}
                  </button>
                  <p className="public-payment-muted">You will only be charged after approving the prompt with your M-Pesa PIN.</p>
                </form>
              )}
            </>
          )}
        </section>

        <footer className="public-payment-footer">
          <div className="public-payment-footer-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="#EDE9DB" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" width="21" height="21">
              <path d="M4 20C4 10.5 10.5 4 20 4c0 9.5-6.5 16-16 16Z" />
              <path d="M4 20c4-6.5 8.5-10 13-12.5" />
            </svg>
          </div>
          <p className="public-payment-footer-tagline">Received with dignity. Cared for with respect. Remembered with love.</p>
          <div className="public-payment-footer-values">
            <span>Dignity</span><b>·</b><span>Care</span><b>·</b><span>Respect</span>
          </div>
          <div className="public-payment-footer-bar">
            <span>© {new Date().getFullYear()} {facilityName}</span>
            <span>Secure M-Pesa Payment Portal</span>
          </div>
        </footer>
      </div>
    </main>
  );
};

export default PublicDeceasedPaymentPage;