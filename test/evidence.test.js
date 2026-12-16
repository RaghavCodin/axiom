const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("cheerio");
const {
  validateListing,
  matchProduct,
  structuredProducts,
} = require("../lib/evidence");
test("category listings are not product evidence", () => {
  for (const text of [
    "Frozen Foods | Chicken ₹145",
    "Frozen yogurt | Ready to eat waffles",
    "Frozen",
    "Waffle maker",
    "No matching frozen waffles found",
  ])
    assert.equal(
      validateListing("frozen waffles", { text }, { price: "₹145", fit: "" }),
      false,
    );
});
test("unrelated prices and missing unit evidence are removed", () => {
  const offer = { price: "₹145", unit: "kg", fit: "" };
  assert.ok(
    validateListing(
      "air compressors",
      { text: "Air compressors | Hose ₹145 per kg" },
      offer,
    ),
  );
  assert.equal(offer.price, "");
  assert.equal(offer.unit, "");
});
test("only the matching line supports a price and pack size", () => {
  const offer = { price: "Rs. 400.00", unit: "8 Pieces", fit: "" };
  assert.ok(
    validateListing(
      "frozen waffles",
      {
        text: "Frozen Waffles Classic 8 Pieces Rs. 400.00 | Chocolate mix ₹145",
      },
      offer,
    ),
  );
  assert.equal(offer.price, "Rs. 400.00");
  assert.equal(offer.unit, "8 Pieces");
  assert.equal(offer.proof, "Frozen Waffles Classic 8 Pieces Rs. 400.00");
});
test("model and grade qualifiers must be present", () => {
  assert.ok(matchProduct("304 steel pipes", "304 stainless steel pipe"));
  assert.ok(!matchProduct("304 steel pipes", "316 stainless steel pipe"));
  assert.ok(!matchProduct("solar panels", "solar lighting"));
});
test("structured product offers respect stock status", () => {
  const $ = load(
    '<script type="application/ld+json">{"@type":"Product","name":"Bearing 6204","offers":[{"priceCurrency":"INR","price":235},{"priceCurrency":"INR","price":100,"availability":"OutOfStock"}]}</script>',
  );
  assert.deepEqual(structuredProducts($), ["Bearing 6204 ₹235"]);
});
test("catalogue fallback requires a matching seller and preserves delivery restrictions", () => {
  const { catalogueOffer } = require("../lib/evidence");
  const page = {
    kind: "Page",
    url: "https://example.com/shop",
    title: "Frozen Waffles – Example",
    text: "Example | Frozen Waffles Classic 8 pieces ₹400 | Berry Mix ₹145",
  };
  const shipping = {
    ...page,
    url: "https://example.com/faq",
    text: "Frozen waffles delivered only in Mumbai.",
  };
  const listing = catalogueOffer("frozen waffles", [page, shipping]);
  assert.equal(listing.price, "₹400");
  assert.equal(listing.shippingUrl, shipping.url);
  assert.equal(
    catalogueOffer("frozen waffles", [
      { ...page, text: "Other retailer | Frozen Waffles ₹400" },
    ]),
    undefined,
  );
  assert.equal(
    catalogueOffer("air compressors", [
      { ...page, title: "Air compressor filters" },
    ]),
    undefined,
  );
  assert.equal(
    matchProduct("frozen waffles", "Ready to Eat Waffles – Frozen Yogurt"),
    false,
  );
});
