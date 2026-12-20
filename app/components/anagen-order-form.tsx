"use client";

import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AnagenState } from "../lib/anagen-states";
import { reportAnagenDiagnostic } from "../lib/anagen-diagnostics";
import { ANAGEN } from "../lib/anagen-offer.mjs";
import { browserUuid } from "../lib/browser-uuid";
import { ANAGEN_WHATSAPP_NOTICE_VERSION } from "../lib/checkout-whatsapp";
import { trackMetaEvent } from "../lib/meta-pixel";
import { currentAnagenCampaign, trackAnagen3, trackAnagen3Meta } from "../lib/anagen3-analytics";
import styles from "../anagen/anagen.module.css";

const keyName = "renova-anagen-pending-order";
const money = (amount: number) => `₦${(amount / 100).toLocaleString("en-NG")}`;
type ReceivedOrder = { orderNumber: string; totalKobo: number; packs: number; alreadyReceived?: boolean };

type AnagenFunnel = "anagen3";

export function AnagenBundleLink({ packs, className, children, funnel, ariaLabel }: {
  packs: number; className: string; children: ReactNode; funnel?: AnagenFunnel; ariaLabel?: string;
}) {
  return <a className={className} href="#order-form" aria-label={ariaLabel}
    onClick={() => selectAnagenPackage(packs, funnel)}>{children}</a>;
}

export function selectAnagenPackage(packs: number, funnel?: AnagenFunnel) {
  window.dispatchEvent(new CustomEvent("renova-anagen-package", { detail: packs }));
  if (!funnel) return;
  const offer = ANAGEN.bundles.find((item) => item.packs === packs);
  if (!offer) return;
  try { trackAnagen3("AnagenPackageSelected", { num_items: packs, value: offer.totalKobo / 100 }); } catch { /* Analytics is optional. */ }
}

export function AnagenOrderForm({ stock, supportPhone, funnel, states }: {
  stock?: number | null; supportPhone: string; funnel?: AnagenFunnel; states: AnagenState[];
}) {
  const [quantity, setQuantity] = useState(1);
  const [stateCode, setStateCode] = useState("");
  const [lgaOptions, setLgaOptions] = useState<{ code: string; areas: { name: string }[] }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [referenceUsed, setReferenceUsed] = useState(false);
  const [received, setReceived] = useState<ReceivedOrder | null>(null);
  const submission = useRef(false);
  const pendingKey = useRef("");
  const initiated = useRef(false);
  const invalidReported = useRef(false);
  const completion = useRef<HTMLElement>(null);
  const bundle = ANAGEN.bundles.find((item) => item.packs === quantity)!;
  // The public landing page does not query/poll Neon for each visitor.
  // The order endpoint always verifies current catalogue availability.
  const available = stock === undefined || (stock !== null && stock >= quantity);
  const localGovernments = lgaOptions?.code === stateCode ? lgaOptions.areas : [];

  useEffect(() => {
    if (!stateCode) return;
    let current = true;
    import("ng-geo-data").then(({ getLGAsByState }) => {
      if (current) setLgaOptions({ code: stateCode, areas: getLGAsByState(stateCode) });
    }).catch(() => {
      // The full address can still be used when optional LGA choices fail to load.
      if (current) setLgaOptions({ code: stateCode, areas: [] });
    });
    return () => { current = false; };
  }, [stateCode]);

  useEffect(() => {
    const selectPackage = (event: Event) => {
      const packs = (event as CustomEvent<number>).detail;
      if (funnel && (submission.current || received || stock === null || (typeof stock === "number" && stock < packs))) return;
      if (ANAGEN.bundles.some((offer) => offer.packs === packs)) { setQuantity(packs); setReceived(null); }
    };
    window.addEventListener("renova-anagen-package", selectPackage);
    return () => window.removeEventListener("renova-anagen-package", selectPackage);
  }, [funnel, received, stock]);

  useEffect(() => {
    if (received) {
      completion.current?.focus();
      completion.current?.scrollIntoView?.({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    }
  }, [received]);

  function beginCheckout() {
    if (initiated.current) return;
    initiated.current = true;
    try {
      if (funnel) trackAnagen3Meta("InitiateCheckout", quantity, bundle.totalKobo);
      else trackMetaEvent("InitiateCheckout", { content_ids: [ANAGEN.slug], content_name: ANAGEN.name, content_type: "product", value: bundle.totalKobo / 100, currency: "NGN", num_items: quantity });
    } catch { /* Analytics cannot prevent an order. */ }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submission.current || !available) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    submission.current = true; setBusy(true); setError(""); setReferenceUsed(false);
    const fields = new FormData(form);
    let timeout: number | undefined;
    try {
      const controller = typeof AbortController === "function" ? new AbortController() : undefined;
      if (controller) timeout = window.setTimeout(() => controller.abort(), 30_000);
      if (!pendingKey.current) {
        try { pendingKey.current = sessionStorage.getItem(keyName) || ""; } catch { /* Private storage may be unavailable. */ }
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(pendingKey.current)) pendingKey.current = browserUuid();
        try { sessionStorage.setItem(keyName, pendingKey.current); } catch { /* In-memory retry protection still works. */ }
      }
      const response = await fetch("/api/anagen/order", {
        method: "POST", headers: { "content-type": "application/json" }, signal: controller?.signal,
        body: JSON.stringify({
          offerVersion: ANAGEN.version, idempotencyKey: pendingKey.current, quantity,
          ...(funnel ? { funnel, campaign: currentAnagenCampaign() } : {}),
          customerConfirmedDeliveryCommitment: fields.get("commitment") === "yes",
          whatsappNoticeVersion: ANAGEN_WHATSAPP_NOTICE_VERSION, website: fields.get("website"),
          details: Object.fromEntries(["fullName", "phone", "whatsappPhone", "streetAddress", "stateCode", "lga"].map((name) => [name, String(fields.get(name) ?? "")])),
        }),
      });
      const payload = await response.json() as ReceivedOrder & { error?: string; code?: string };
      if (payload.code === "REFERENCE_USED") setReferenceUsed(true);
      if (!response.ok || !payload.orderNumber || !Number.isInteger(payload.totalKobo)) {
        if (funnel) reportAnagenDiagnostic("order-rejected");
        if (funnel && [400, 409, 413].includes(response.status)) {
          try { trackAnagen3("AnagenOrderValidationError", { reason: payload.code === "REFERENCE_USED" ? "duplicate_reference" : response.status === 409 ? "offer_or_stock" : "invalid_input" }); } catch { /* Analytics is optional. */ }
        }
        throw new Error(payload.error || "We could not confirm the order. Please retry with the same details.");
      }
      try {
        if (funnel) {
          if (response.status === 201 && payload.alreadyReceived === false) trackAnagen3Meta("Purchase", payload.packs, payload.totalKobo, payload.orderNumber);
        } else if (!payload.alreadyReceived) trackMetaEvent("Purchase", { content_ids: [ANAGEN.slug], content_name: ANAGEN.name, content_type: "product", value: payload.totalKobo / 100, currency: "NGN", num_items: payload.packs, order_id: payload.orderNumber, payment_method: "cash_on_delivery" }, payload.orderNumber);
      } catch { /* A recorded order must not be retried because analytics failed. */ }
      try { sessionStorage.removeItem(keyName); } catch { /* No customer details are stored here. */ }
      pendingKey.current = ""; form.reset(); setQuantity(1); setStateCode(""); setReceived(payload);
      window.dispatchEvent(new CustomEvent("renova-anagen-completed"));
    } catch (reason) {
      if (funnel) reportAnagenDiagnostic("checkout-error");
      setError(reason instanceof Error ? reason.message : "The connection was interrupted. Retry with the same details; your reference prevents duplicate orders.");
    } finally { window.clearTimeout(timeout); submission.current = false; setBusy(false); }
  }

  if (received) return <><section id="anagen-order-confirmed" ref={completion} className={styles.success} data-anagen-funnel={funnel} tabIndex={-1} aria-live="polite">
    <span className={styles.successMark} aria-hidden="true">✓</span>
    <p className={styles.eyebrow}>{funnel ? "Order received" : "Renova order confirmed"}</p>
    <h2>Thank you. Your Anagen order is in.</h2>
    <p>{received.packs} {received.packs === 1 ? "sachet" : "sachets"} · <strong>{money(received.totalKobo)}</strong> payable on delivery. Doorstep delivery is free.</p>
    <div className={styles.reference} data-order-reference={funnel}><span>Your order number</span><strong>{received.orderNumber}</strong></div>
    <p>Keep your phone available. Renova will contact you to arrange delivery and send WhatsApp updates to the number provided, or your delivery number if you left WhatsApp blank.</p>
    <p><strong>Estimated delivery: {ANAGEN.estimate}.</strong>{!funnel && " Same-day delivery in state capitals is subject to address and dispatch confirmation."}</p>
    <div className={styles.successActions} data-success-actions={funnel}><Link href={`/track-order?orderNumber=${encodeURIComponent(received.orderNumber)}`} className={styles.button}>Track your order</Link><button type="button" className={styles.secondaryButton} onClick={() => { setReceived(null); setError(""); initiated.current = false; window.dispatchEvent(new CustomEvent("renova-anagen-package", { detail: 1 })); }}>Place another order</button></div>
  </section><FloatingAnagenWhatsApp supportPhone={supportPhone} /></>;

  return <><div className={styles.orderCard} data-anagen-funnel={funnel}>
    <header className={styles.sectionIntro}>
      {!funnel && <p className={styles.eyebrow}>Your Anagen, on its way</p>}
      <h2>Where should we deliver?</h2>
      <p>{funnel ? `${bundle.label} · ${money(bundle.totalKobo)} · Free delivery` : "Free doorstep delivery. Pay only when your order arrives."}</p>
    </header>
    {stock === null ? <p className={styles.formNotice} role="status">Ordering is temporarily unavailable. Please contact Renova for help.</p> : typeof stock === "number" && stock < 1 ? <p className={styles.formNotice} role="status">Anagen is currently unavailable. Please check back or contact Renova.</p> : null}
    <form onSubmit={submit} onFocus={beginCheckout} className={styles.form} onInvalid={funnel ? (event) => {
      if (invalidReported.current) return;
      invalidReported.current = true;
      requestAnimationFrame(() => { invalidReported.current = false; });
      const field = (event.target as HTMLInputElement).name;
      const checkoutFields = ["fullName", "phone", "whatsappPhone", "streetAddress", "stateCode", "lga", "commitment"];
      if (checkoutFields.includes(field)) {
        try { trackAnagen3("AnagenOrderValidationError", { field, reason: "invalid_input" }); } catch { /* Analytics is optional. */ }
      }
    } : undefined}>
      <fieldset disabled={busy || stock === null || (typeof stock === "number" && stock < 1)}>
        <label htmlFor="anagen-full-name">Full name <span>*</span><input id="anagen-full-name" name="fullName" autoComplete="name" required maxLength={120} placeholder="Your full name" /></label>
        <div className={styles.twoColumns}>
          <label htmlFor="anagen-phone">Delivery phone number <span>*</span><input id="anagen-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={32} placeholder="08012345678" /></label>
          <label htmlFor="anagen-whatsapp">WhatsApp phone number <small>Optional</small><input id="anagen-whatsapp" name="whatsappPhone" type="tel" inputMode="tel" autoComplete="section-whatsapp tel" maxLength={32} placeholder="Your WhatsApp number" aria-describedby="anagen-whatsapp-help" /></label>
        </div>
        <p id="anagen-whatsapp-help" className={styles.fieldHint}>Leave blank to use your delivery number for WhatsApp updates.</p>
        <label htmlFor="anagen-address">Full delivery address <span>*</span><textarea id="anagen-address" name="streetAddress" autoComplete="street-address" required maxLength={600} rows={3} placeholder="House number, street, area or city, and a nearby landmark" aria-describedby="anagen-address-help" /></label>
        <p id="anagen-address-help" className={styles.fieldHint}>Include your town or city here so our delivery team can find you.</p>
        <div className={styles.twoColumns}>
          <label htmlFor="anagen-state">State <span>*</span><select id="anagen-state" name="stateCode" autoComplete="address-level1" required value={stateCode} onChange={(event) => setStateCode(event.target.value)}><option value="">Select your state</option>{states.map((state) => <option key={state.code} value={state.code}>{state.code === "FC" ? "FCT — Abuja" : state.name}</option>)}</select></label>
          <label htmlFor="anagen-lga">Local government area <small>Optional</small><select id="anagen-lga" name="lga" key={stateCode} defaultValue="" disabled={!stateCode}><option value="">{!stateCode ? "Select your state first" : lgaOptions?.code === stateCode ? "Leave blank if you’re not sure" : "Loading local government areas…"}</option>{localGovernments.map((area) => <option key={area.name} value={area.name}>{area.name}</option>)}</select></label>
        </div>
        <label htmlFor="anagen-quantity">Choose your sachets <span>*</span><select id="anagen-quantity" name="quantity" value={quantity} onChange={(event) => {
          const packs = Number(event.target.value);
          setQuantity(packs);
          selectAnagenPackage(packs, funnel);
        }}>{ANAGEN.bundles.map((offer) => <option key={offer.packs} value={offer.packs} disabled={typeof stock === "number" && stock < offer.packs}>{offer.label} — {money(offer.totalKobo)}{offer.savingKobo ? ` (save ${money(offer.savingKobo)})` : ""}</option>)}</select></label>
        <div className={styles.orderTotal} data-order-total={funnel} aria-live={funnel ? "polite" : undefined}><span>{bundle.label} of Anagen <small>Application guide included</small></span><strong>{money(bundle.totalKobo)}</strong><span>Doorstep delivery</span><b>FREE</b><span className={styles.totalLabel}>Pay on delivery</span><strong>{money(bundle.totalKobo)}</strong></div>
        <label className={styles.agreement} htmlFor="anagen-commitment"><input id="anagen-commitment" name="commitment" type="checkbox" value="yes" required /><span>I confirm that I intend to receive this order and pay {money(bundle.totalKobo)} on delivery.</span></label>
        <p className={styles.updatesNotice}>By placing this order, you request confirmation and daily delivery updates on WhatsApp using your WhatsApp number, or your delivery number if left blank. <Link href="/privacy">Privacy policy</Link>.</p>
        <div className={styles.honeypot} aria-hidden="true"><label htmlFor="anagen-website">Website<input id="anagen-website" name="website" tabIndex={-1} autoComplete="off" /></label></div>
        {funnel && typeof stock === "number" && stock > 0 && stock < quantity && <p className={styles.formNotice} role="status">This quantity is currently unavailable. Choose an available quantity.</p>}
        {error && <p className={styles.formError} role="alert">{error}</p>}
        {referenceUsed && <button className={styles.secondaryButton} type="button" onClick={() => {
          pendingKey.current = "";
          try { sessionStorage.removeItem(keyName); } catch { /* In-memory key is cleared too. */ }
          setReferenceUsed(false); setError("");
        }}>Create a separate new order</button>}
        <button className={styles.submitButton} disabled={busy || !available} type="submit">{busy ? "Confirming your order…" : funnel ? "Place my order — pay on delivery" : `Place order — ${money(bundle.totalKobo)} on delivery`}</button>
        <p className={styles.secureNote}>No payment is collected now. Fields marked * are required.</p>
      </fieldset>
    </form>
  </div><FloatingAnagenWhatsApp supportPhone={supportPhone} /></>;
}

function FloatingAnagenWhatsApp({ supportPhone }: { supportPhone: string }) {
  if (!supportPhone) return null;
  return <a className={styles.floatingWhatsApp} data-anagen-whatsapp-support href={`https://wa.me/${supportPhone}?text=${encodeURIComponent("Hello Renova, I have a question about Anagen.")}`} target="_blank" rel="noopener noreferrer" aria-label="Chat with Renova on WhatsApp" title="Chat with Renova on WhatsApp">
    <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><path d="M12 2a9.8 9.8 0 0 0-8.5 14.7L2 22l5.4-1.4A9.8 9.8 0 1 0 12 2zm0 1.9a7.9 7.9 0 1 1-4 14.8l-.3-.2-3 .8.8-2.9-.2-.3A7.9 7.9 0 0 1 12 3.9zm-3 3.4c-.3 0-.6.1-.8.4-.3.3-1 1-1 2.2 0 1.3 1 2.7 1.1 2.9.2.2 1.9 3 4.7 4.1.7.3 1.1.4 1.5.5.6.2 1.1.1 1.5 0 .5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.6-.3l-1.7-.8c-.3-.1-.5-.2-.7.1l-.8 1c-.2.2-.4.2-.7.1a6.3 6.3 0 0 1-1.9-1.2 7 7 0 0 1-1.3-1.6c-.1-.3 0-.4.1-.6l.5-.5.2-.4c.1-.2 0-.4 0-.5l-.8-1.9c-.2-.5-.4-.5-.6-.5H9z" /></svg>
  </a>;
}
