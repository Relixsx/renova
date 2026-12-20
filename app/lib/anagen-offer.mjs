// Shared by the landing page, server checkout and one-time product setup.
// Amounts are integer kobo. Never take a selling price from a form submission.
export const ANAGEN = Object.freeze({
  slug: "anagen",
  path: "/anagen",
  sku: "REN-ANAGEN-10G",
  name: "Anagen Organic Hair Growth Treatment",
  version: "anagen-2026-12-20",
  estimate: "1–2 working days",
  shippingName: "Anagen doorstep delivery",
  categorySlug: "health-beauty",
  bundles: Object.freeze([
    { packs: 1, label: "1 sachet", totalKobo: 1120000, regularKobo: 1650000, savingKobo: 530000 },
    { packs: 2, label: "2 sachets", totalKobo: 1950000, regularKobo: 2240000, savingKobo: 290000 },
    { packs: 3, label: "3 sachets", totalKobo: 2600000, regularKobo: 3360000, savingKobo: 760000 },
  ]),
});

export function anagenProductValues(openingStock) {
  if (!Number.isInteger(openingStock) || openingStock < 0 || openingStock > 100000) {
    throw new Error("Enter the actual available pack count, from 0 to 100000.");
  }
  return {
    name: ANAGEN.name, slug: ANAGEN.slug, sku: ANAGEN.sku,
    category_slug: ANAGEN.categorySlug,
    short_description: "Herbal hair-care blend. Each unit is one large sachet with an application guide. Free doorstep delivery; pay on delivery.",
    description: "Anagen is a solid herbal hair-care blend for mixing with your preferred hair cream or oil. Each unit is one large sachet with a step-by-step application guide. Choose 1 sachet for ₦11,200, 2 sachets for ₦19,500 or 3 sachets for ₦26,000 on the dedicated Anagen page. Free doorstep delivery nationwide. Same-day delivery in state capitals; estimated delivery 1–2 working days, subject to address and dispatch confirmation.",
    price_kobo: ANAGEN.bundles[0].totalKobo, compare_at_kobo: ANAGEN.bundles[0].regularKobo,
    image_url: "/anagen/ari.jpg",
    gallery_json: JSON.stringify(["/anagen/raw.jpg", "/anagen/anagenraw.jpg", "/anagen/ari.jpg", "/anagen/Anagen.jpg", "/anagen/anagenbag.jpg", "/anagen/anagenbagg.png"]),
    variants_json: JSON.stringify(["1 large sachet"]),
    specifications_json: JSON.stringify({ "Unit": "1 large sachet", "Product form": "Herbal blend", "Order page": ANAGEN.path }),
    brand: "Anagen", model: "Herbal Hair Reviver", weight: "",
    package_contents: "1 large sachet of Anagen natural mix powder and a printed application guide",
    care_instructions: "Follow the application guide supplied with the product.",
    stock: openingStock, payment_mode: "cash_on_delivery", badge: "Anagen offer",
    is_featured: false, is_published: true, is_test_data: false,
    page_template: "standard", supplier_name: "", supplier_url: "",
    chatbot_knowledge: "Order Anagen at /anagen. The dedicated page offers 1 sachet for ₦11,200, 2 for ₦19,500 and 3 for ₦26,000. Free doorstep delivery and payment on delivery. Each unit is one large sachet with an application guide.",
    chatbot_faq_json: JSON.stringify([
      { question: "Where can I order Anagen?", answer: "Use the order form at /anagen to select your bundle, address and separate WhatsApp number." },
      { question: "What are the Anagen bundle prices?", answer: "1 sachet: ₦11,200. 2 sachets: ₦19,500. 3 sachets: ₦26,000. Doorstep delivery is free and payment is on delivery." },
      { question: "When will Anagen arrive?", answer: "Same-day delivery is offered in state capitals. Estimated delivery is 1–2 working days, subject to address and dispatch confirmation." },
    ]),
  };
}
