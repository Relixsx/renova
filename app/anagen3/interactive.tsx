"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AnagenOrderForm, selectAnagenPackage } from "../components/anagen-order-form";
import { ANAGEN } from "../lib/anagen-offer.mjs";
import type { AnagenState } from "../lib/anagen-states";
import { reportAnagenDiagnostic } from "../lib/anagen-diagnostics";
import { onMetaPixelReady } from "../lib/meta-pixel";
import { trackAnagen3, trackAnagen3Meta } from "../lib/anagen3-analytics";
import styles from "./anagen3.module.css";

type Bundle = typeof ANAGEN.bundles[number];
const OfferContext = createContext<{ stock?: number | null; selected: Bundle }>({ selected: ANAGEN.bundles[0] });
const money = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG")}`;

export function Anagen3Stock({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState(ANAGEN.bundles[0]);

  useEffect(() => {
    function syncPackage(event: Event) {
      const packs = (event as CustomEvent<number>).detail;
      const bundle = ANAGEN.bundles.find(option => option.packs === packs);
      if (bundle) setSelected(bundle);
    }
    window.addEventListener("renova-anagen-package", syncPackage);
    return () => window.removeEventListener("renova-anagen-package", syncPackage);
  }, []);

  const [stock, setStock] = useState<number | null>();
  useEffect(() => {
    const controller = typeof AbortController === "function" ? new AbortController() : undefined;
    let active = true;
    fetch("/api/anagen/availability", { signal: controller?.signal, priority: "low" }).then(async (response) => {
      if (!active) return;
      if (!response.ok) { reportAnagenDiagnostic("availability-error"); return; }
      const { capacity } = await response.json();
      if (active && (capacity === null || (Number.isInteger(capacity) && capacity >= 0 && capacity <= ANAGEN.bundles.length))) {
        setStock(capacity);
      }
    }).catch(() => {
      if (active) reportAnagenDiagnostic("availability-error");
    });
    return () => { active = false; controller?.abort(); };
  }, []);
  return <OfferContext.Provider value={{ stock, selected }}>{children}</OfferContext.Provider>;
}

export function Anagen3Packages() {
  const { stock, selected } = useContext(OfferContext);
  const unavailable = (packs: number) => stock === null || (stock !== undefined && packs > stock);

  return <div id="packages" className={styles.packages}>
    <fieldset>
      <legend>Choose your sachets</legend>
      <div className={styles.packageGrid}>
        {ANAGEN.bundles.map(bundle => (
          <label key={bundle.packs} className={styles.packageCard}>
            <span>
              <input type="radio" name="anagen-package" value={bundle.packs}
                checked={bundle.packs === selected.packs}
                disabled={unavailable(bundle.packs)}
                onChange={() => selectAnagenPackage(bundle.packs, "anagen3")} />
              {bundle.label}
            </span>
            <del aria-label={`${bundle.packs === 1 ? "Regular price" : "Price when bought separately"} ${money(bundle.regularKobo)}`} title={bundle.packs === 1 ? "Regular price" : "Price when bought separately"}>{money(bundle.regularKobo)}</del>
            <strong className={styles.promoPrice}>{money(bundle.totalKobo)}</strong>
            <small>{unavailable(bundle.packs) ? "Unavailable" :
              `Save ${money(bundle.savingKobo)}`}</small>
          </label>
        ))}
      </div>
    </fieldset>
    {unavailable(selected.packs) ?
      <button id="anagen3-primary" className={styles.button} type="button" disabled>Quantity unavailable</button> :
      <a id="anagen3-primary" href="#order-form" className={styles.button}>
        <span>Order now · {money(selected.totalKobo)}</span><span aria-hidden="true">→</span>
      </a>}
  </div>;
}

export function Anagen3Checkout({ supportPhone, states }: { supportPhone: string; states: AnagenState[] }) {
  const { stock } = useContext(OfferContext);
  return <AnagenOrderForm stock={stock} supportPhone={supportPhone} states={states} funnel="anagen3" />;
}

export function Anagen3StickyOrder() {
  const [visible, setVisible] = useState(false);
  const { stock, selected } = useContext(OfferContext);

  useEffect(() => {
    let viewed = false;
    const stopPixel = onMetaPixelReady(() => {
      if (!viewed) viewed = trackAnagen3Meta("ViewContent", 1, ANAGEN.bundles[0].totalKobo);
    });
    const cta = document.getElementById("packages");
    const section = document.getElementById("order-form");
    if (!cta || !section || typeof IntersectionObserver === "undefined") return stopPixel;
    const hero = cta;
    const form = section;

    let reached = false;
    let tracked = false;
    function trackForm() {
      if (reached && !tracked && window.fbq) {
        trackAnagen3("AnagenOrderFormReached", {}, true);
        tracked = true;
      }
    }
    const stopFormPixel = onMetaPixelReady(trackForm);
    const observer = new IntersectionObserver(() => {
      const bounds = form.getBoundingClientRect();
      const formVisible = bounds.top < window.innerHeight && bounds.bottom > 0;
      if (formVisible) {
        reached = true;
        trackForm();
      }
      setVisible(hero.getBoundingClientRect().bottom <= 0 && bounds.top >= window.innerHeight);
    });
    observer.observe(hero);
    observer.observe(form);
    return () => {
      stopPixel();
      stopFormPixel();
      observer.disconnect();
    };
  }, []);

  if (!visible || stock === null || (stock !== undefined && stock < selected.packs)) return null;
  return <div className={styles.stickyBar}>
    <a href="#order-form" className={styles.button}>Order now · {money(selected.totalKobo)} <span aria-hidden="true">→</span></a>
  </div>;
}

export function Anagen3Testimonials({ children }: { children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const rail = list.current;
    if (!rail) return;
    function updateButtons() {
      if (!rail) return;
      setAtStart(rail.scrollLeft <= 1);
      setAtEnd(rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1);
    }
    updateButtons();
    rail.addEventListener("scroll", updateButtons);
    window.addEventListener("resize", updateButtons);
    return () => {
      rail.removeEventListener("scroll", updateButtons);
      window.removeEventListener("resize", updateButtons);
    };
  }, []);

  function move(direction: number) {
    const rail = list.current;
    if (!rail) return;
    const [first, second] = rail.querySelectorAll("li");
    rail.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft) });
  }

  return <>
    <header className={styles.reviewsHeading}>
      <h2 id="testimonials-heading">Customer messages</h2>
      <div>
        <button type="button" disabled={atStart} aria-label="Previous testimonial" onClick={() => move(-1)}>←</button>
        <button type="button" disabled={atEnd} aria-label="Next testimonial" onClick={() => move(1)}>→</button>
      </div>
    </header>
    <ul ref={list} className={styles.testimonialGrid} aria-label="WhatsApp testimonials">{children}</ul>
  </>;
}
