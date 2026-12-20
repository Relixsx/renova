/* eslint-disable @next/next/no-img-element -- Campaign photos have locally optimized responsive variants. */
import type { Metadata } from "next";
import Link from "next/link";
import { ANAGEN } from "../lib/anagen-offer.mjs";
import { anagenStates } from "../lib/anagen-states";
import { absoluteUrl } from "../lib/site";
import { Anagen3Checkout, Anagen3Packages, Anagen3StickyOrder, Anagen3Stock, Anagen3Testimonials } from "./interactive";
import { previewImage } from "./previews";
import { AnagenDiagnostics } from "./diagnostics";
import styles from "./anagen3.module.css";

const title = "Anagen Hair Reviver · From ₦11,200";
const description = "Anagen is a concentrated herbal hair-care blend available in individual sachets with an application guide. Free doorstep delivery and pay on delivery with Renova.";
const heroImage = "/anagen3/pack-860.webp";
const shortScreen = "(max-width: 480px) and (max-height: 720px)";
const productPreview = previewImage(heroImage,
  shortScreen + " clamp(172px, 52vw, 220px), (max-width: 850px) clamp(198px, 62vw, 340px), clamp(294px, 35vw, 420px)");
const heroComparisonSizes = shortScreen + " clamp(306px, 94vw, 392px), (max-width: 850px) clamp(352px, 110.4vw, 606px), clamp(523px, 62.3vw, 748px)";
const testimonialSizes = "(max-width: 600px) min(82vw, 345px), (max-width: 850px) 42vw, min(30vw, 350px)";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/anagen3" },
  openGraph: { title, description, url: "/anagen3", type: "website", images: [{ url: absoluteUrl(heroImage), width: 860, height: 860, alt: "Anagen Hair Reviver silver pouch" }] },
  twitter: { card: "summary_large_image", title, description, images: [absoluteUrl(heroImage)] },
};

const icons = {
  arrow: "M5 12h14m-6-6 6 6-6 6",
  check: "m4 12 5 5L20 6",
  box: "m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v10M7 5l10 4",
  truck: "M2 6h12v10H2zm12 4h4l4 4v2h-8M7 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  leaf: "M20 3c-4 3-11 0-15 6a7 7 0 0 0 10 10c5-3 6-10 5-16ZM3 21l11-11",
  guide: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14",
  wallet: "M3 6h17a2 2 0 0 1 2 2v11H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM22 10h-6a2 2 0 0 0 0 5h6M4 6l12-3 1 3",
};

type IconName = keyof typeof icons;

function Icon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

const testimonialScreenshots = [1, 2, 3, 4, 5].map(number => ({
  src: `/anagen3/testimonials/whatsapp-${number}.png`,
  alt: `Anagen WhatsApp testimonial screenshot ${number}`,
}));

const customerPhotos = [1, 7, 4, 2, 3, 5, 6, 8, 9].map(number => ({
  src: `/anagen/customer-gallery/photo-${String(number).padStart(2, "0")}.webp`,
  width: 1080,
  height: 810,
  sizes: number === 1 ? heroComparisonSizes : "(max-width: 680px) calc(100vw - 32px), min(48vw, 565px)",
  alt: `Before and after hair comparison ${number}, shared with Renova`,
}));

const heroComparison = {
  src: "/anagen3/hero-comparison.webp",
  width: 1536,
  height: 1024,
  sizes: heroComparisonSizes,
};
const gallery = customerPhotos.slice(1);
const featured = gallery.slice(0, 2);
const additional = gallery.slice(2);
const heroComparisonPreview = previewImage(heroComparison.src, heroComparison.sizes);

const supplierPhotos = [
  { src: "/anagen/hair1.jpg", width: 246, height: 132, alt: "Before and after views of the top of the scalp, shared by Anagen’s supplier" },
  { src: "/anagen/hair2.jpg", width: 246, height: 144, alt: "Before and after photos of the crown, shared by Anagen’s supplier" },
  { src: "/anagen/hair3.jpg", width: 246, height: 141, alt: "Before and after photos of the side hairline, shared by Anagen’s supplier" },
];

function ComparisonPhoto({ src, width, height, alt, sizes }: {
  src: string; width: number; height: number; alt: string; sizes?: string;
}) {
  return <figure className={styles.proofPhoto}>
    <a href={src} title="View full-size photo">
      <img {...(sizes ? previewImage(src, sizes) : { src })} width={width} height={height} alt={alt} loading="lazy" decoding="async" />
    </a>
  </figure>;
}

export default function Anagen3Page() {
  const supportPhone = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  const [starter] = ANAGEN.bundles;
  const support = supportPhone ? `https://wa.me/${supportPhone}` : "mailto:support@shoprenova.com.ng";
  const questions: [string, React.ReactNode][] = [
    ["What comes with my order?", "Each unit is one large sealed sachet of Anagen natural mix. A printed application guide is included."],
    ["Can I use my own hair cream or oil?", "Yes. Follow the included instructions to mix Anagen with your preferred hair cream or oil."],
    ["How much does delivery cost?", "Doorstep delivery is free on every bundle shown on this page."],
    ["When should I expect my order?", `Same-day delivery in state capitals is subject to address and dispatch confirmation. Elsewhere, estimated delivery is ${ANAGEN.estimate}.`],
    ["How do I track my order?", <>Keep the reference shown after you submit the form. Use it to <Link href="/track-order" prefetch={false}>track your order</Link> or contact <a href={support}>Renova support</a>.</>],
    ["What is the return policy?", <>See Renova’s <Link href="/returns" prefetch={false}>returns policy</Link> for eligibility and fees. Request an eligible return within seven calendar days of delivery.</>],
  ];
  const jsonLd = { "@context": "https://schema.org", "@type": "Product", name: ANAGEN.name, sku: ANAGEN.sku, brand: { "@type": "Brand", name: "Anagen" }, description, image: absoluteUrl(heroImage), offers: { "@type": "Offer", url: absoluteUrl("/anagen3"), price: (starter.totalKobo / 100).toFixed(2), priceCurrency: "NGN" } };

  return <main className={styles.page}>
    {process.env.NEXT_PUBLIC_RENOVA_ANAGEN_DIAGNOSTICS === "1" && <AnagenDiagnostics />}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <header className={styles.masthead}>
      <div className={styles.container}>
        <Link href="/anagen3" prefetch={false} className={styles.brand} aria-label="Anagen by Renova">anagen<span aria-hidden="true">.</span><small>BY RENOVA</small></Link>
        <div className={styles.promoStrip} aria-label="Current offer">
          <span className={styles.promoLabel}>PROMO</span>
          <span className={styles.freeDelivery}><Icon name="truck" /> Free delivery</span>
          <span title="Subject to address and dispatch confirmation"><Icon name="check" /> Same-day delivery in state capitals</span>
        </div>
        <nav aria-label="Anagen">
          <a href="#packages" className={styles.navLink}>Sachets</a>
          <a href="#customer-photos" className={styles.navLink}>Before &amp; after</a>
          <a href="#customer-testimonials" className={styles.navLink}>Testimonials</a>
          <a href="#faq" className={styles.navLink}>FAQ</a>
          <a href="#order-form" className={styles.headerOrder}>Order now <Icon name="arrow" /></a>
        </nav>
      </div>
    </header>

    <Anagen3Stock>
      <section className={styles.hero} aria-labelledby="anagen3-heading">
        <div className={`${styles.container} ${styles.heroGrid}`}>
          <header className={styles.heroHeading}>
            <h1 id="anagen3-heading">Anagen <span>Hair Reviver</span></h1>
            <p>Herbal care for your scalp, hairline and edges. <span>Mix it with your favourite hair cream or oil.</span></p>
          </header>
          <div className={styles.heroMedia}>
            <figure className={styles.heroPhoto}>
              <div className={styles.packPhoto}>
                <img {...productPreview} width="860" height="860" loading="eager" fetchPriority="high" data-anagen-hero-product alt="Actual Anagen Hair Reviver pouch in silver packaging" />
              </div>
              <a className={styles.heroComparison} href={heroComparison.src} aria-label="View the full-size before and after hair photos of a man, shared with Renova">
                <span className={styles.heroPortrait}>
                  <img {...heroComparisonPreview} width={heroComparison.width} height={heroComparison.height} alt="" />
                  <span>Before</span>
                </span>
                <span className={styles.heroPortrait}>
                  <img {...heroComparisonPreview} width={heroComparison.width} height={heroComparison.height} alt="" />
                  <span>After</span>
                </span>
              </a>
            </figure>
            <div className={styles.heroLinks}>
              <a href="#customer-photos">More photos <Icon name="arrow" /></a>
              <a href="#customer-testimonials">Testimonials <Icon name="arrow" /></a>
            </div>
          </div>
          <div className={styles.heroAction}>
            <Anagen3Packages />
            <div className={styles.heroTrust}>
              <span><Icon name="truck" /> Free delivery</span>
              <span><Icon name="wallet" /> Pay on delivery</span>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.container} ${styles.included}`} aria-labelledby="inside-heading">
        <h2 id="inside-heading">What comes with your order</h2>
        <ul>
          <li><Icon name="box" /><div><h3>Large sealed sachet</h3><p>One large sachet of herbal powder per unit.</p></div></li>
          <li><Icon name="leaf" /><div><h3>Herbal blend</h3><p>Fenugreek, amla, moringa and rosemary.</p></div></li>
          <li><Icon name="guide" /><div><h3>Printed guide</h3><p>Step-by-step instructions for mixing and applying Anagen.</p></div></li>
        </ul>
      </section>

      <section id="customer-photos" className={styles.proof} aria-labelledby="proof-heading">
        <div className={`${styles.container} ${styles.section}`}>
          <h2 id="proof-heading">Before &amp; after photos</h2>
          <p>Shared by Anagen customers. Individual results vary.</p>
          <div className={styles.proofGrid}>
            {featured.map(photo => <ComparisonPhoto key={photo.src} {...photo} />)}
          </div>
          <details className={styles.morePhotos}>
            <summary>
              <span>View {additional.length + supplierPhotos.length} more photos</span>
              <span>Show fewer photos</span>
            </summary>
            <div className={styles.proofGrid}>
              {additional.map(photo => <ComparisonPhoto key={photo.src} {...photo} />)}
            </div>
            <h3>Photos shared by Anagen’s supplier</h3>
            <div className={styles.proofGrid}>
              {supplierPhotos.map(photo => <ComparisonPhoto key={photo.src} {...photo} />)}
            </div>
          </details>
        </div>
      </section>

      <section id="customer-testimonials" aria-labelledby="testimonials-heading">
        <div className={`${styles.container} ${styles.section}`}>
          <Anagen3Testimonials>
            {testimonialScreenshots.map(({ src, alt }) => (
              <li key={src}>
                <a href={src} aria-label={`View ${alt} at full size`}>
                  <img {...previewImage(src, testimonialSizes)} alt={alt} width="941" height="1672" loading="lazy" decoding="async" />
                </a>
              </li>
            ))}
          </Anagen3Testimonials>
        </div>
      </section>

      <section id="order-form" className={styles.checkout} aria-label="Anagen order form">
        <div className={`${styles.container} ${styles.section} ${styles.checkoutGrid}`}>
          <aside className={styles.checkoutInfo}>
            <h2>Ready to order?</h2>
            <p>Enter your delivery details and keep your phone nearby so we can confirm your order.</p>
            <ul>
              <li><Icon name="wallet" /> Pay when you receive it</li>
              <li><Icon name="truck" /> Free doorstep delivery</li>
              <li><Icon name="check" /> Same-day delivery in state capitals, subject to confirmation; otherwise {ANAGEN.estimate}</li>
            </ul>
          </aside>
          <div className={styles.formFrame}><Anagen3Checkout supportPhone={supportPhone} states={anagenStates} /></div>
        </div>
      </section>
      <Anagen3StickyOrder />
    </Anagen3Stock>

    <section id="faq" aria-labelledby="faq-heading">
      <div className={`${styles.container} ${styles.section} ${styles.faqGrid}`}>
        <h2 id="faq-heading">Questions about Anagen?</h2>
        <div className={styles.questions}>{questions.map(([question, answer]) =>
          <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>
        )}</div>
      </div>
    </section>

    <footer className={styles.footer}><div className={styles.container}>
      <Link href="/shop" prefetch={false} className={styles.brand}>anagen<span aria-hidden="true">.</span><small>BY RENOVA</small></Link>
      <nav aria-label="Footer">
        <Link href="/track-order" prefetch={false}>Track order</Link><Link href="/delivery" prefetch={false}>Delivery</Link><Link href="/returns" prefetch={false}>Returns</Link><Link href="/privacy" prefetch={false}>Privacy</Link><Link href="/terms" prefetch={false}>Terms</Link><a href={support}>Contact Renova</a>
      </nav>
    </div></footer>
  </main>;
}
