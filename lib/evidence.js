const clean = (text) =>
  String(text || "")
    .replace(/\s+/g, " ")
    .trim();
const money = /(?:₹|INR\b|Rs\.?)\s*[\d,]+(?:\.\d+)?/gi;
const unavailable =
  /\b(no (?:specific|matching|results|products|items)|not (?:available|found|listed|confirmed)|unavailable|out of stock|sold out|does not (?:stock|sell|offer))\b/i;
function tokens(text) {
  return (
    clean(text)
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) || []
  )
    .filter(
      (t) =>
        ![
          "the",
          "for",
          "of",
          "a",
          "an",
          "and",
          "in",
          "to",
          "buy",
          "supply",
          "wholesale",
          "bulk",
        ].includes(t),
    )
    .map((t) =>
      t
        .replace(/(box|glass|brush|switch)es$/, "$1")
        .replace(/([^sui])s$/, "$1"),
    );
}
function matchProduct(item, line) {
  if (/[|–—]/.test(line))
    return line.split(/[|–—]/).some((part) => matchProduct(item, part));
  const accessory =
    /\b(parts|filters?|accessories|premix|mixes|spares|manuals?|repair|resources|replacement|maintenance)\b/i;
  if (accessory.test(line) && !accessory.test(item)) return false;
  const words = tokens(item),
    found = tokens(line);
  if (!words.length || unavailable.test(line)) return false;
  const width = words.length + 5;
  return found.some(
    (word, i) =>
      words.includes(word) &&
      words.every((w) => found.slice(i, i + width).includes(w)),
  );
}
function catalogueOffer(item, pages) {
  // Restrict automatic price recovery to a seller's own matching catalogue.
  for (const page of pages) {
    if (
      page.kind !== "Page" ||
      !matchProduct(item, page.title) ||
      /\b(blog|news|guide|what is|how to|comparison|reviews?)\b/i.test(
        page.title,
      )
    )
      continue;
    const host = new URL(page.url).hostname.replace(/^www\./, "").split(".")[0];
    const company = clean(page.text.split(" | ")[0]);
    if (
      host.length < 4 ||
      company.length > 55 ||
      company.toLowerCase().replace(/[^a-z0-9]/g, "") !== host
    )
      continue;
    const offer = {
      company,
      kind: "Catalogue",
      url: page.url,
      links: [page.url],
      price: "",
      unit: "",
      location: "",
      contact: "",
      moq: "",
      review: "",
      fit: "Listed in the company catalogue. Confirm stock, delivery area and order size.",
    };
    const lines = productLines(page, item);
    const prices = lines.filter(
      (line) =>
        line.length < 140 &&
        line.match(money)?.length === 1 &&
        /\d+\s*(?:pieces?|pcs|kg|bags?|litres?|units?|packs?)\b/i.test(line),
    );
    if (prices.length) {
      offer.price = prices[0].match(money)[0];
      offer.unit = prices[0].match(
        /\d+\s*(?:pieces?|pcs|kg|bags?|litres?|units?|packs?)\b/i,
      )[0];
    }
    if (!validateListing(item, page, offer)) continue;
    for (const related of pages) {
      const fields = related.text.split(" | ");
      const contact = fields.find(
        (value) =>
          /^[^@\s]+@[^@\s]+\.[a-z]+$/i.test(value) ||
          /^\+?[\d -]{10,16}$/.test(value),
      );
      if (contact && !offer.contact) {
        offer.contact = contact;
        offer.links.push(related.url);
      }
      const shipping = fields.find(
        (value) =>
          matchProduct(item, value) &&
          /deliver|ship/i.test(value) &&
          /\b(locally|only|select|restricted|except)\b/i.test(value),
      );
      if (shipping && !offer.shipping) {
        offer.shipping = shipping;
        offer.shippingUrl = related.url;
      }
    }
    return offer;
  }
}
function structuredProducts($) {
  const records = [];
  function visit(node, depth = 0) {
    if (!node || typeof node !== "object" || depth > 8 || records.length > 80)
      return;
    if (Array.isArray(node)) {
      for (const entry of node) visit(entry, depth + 1);
      return;
    }
    if (
      [node["@type"]].flat().includes("Product") &&
      typeof node.name === "string"
    ) {
      for (const offer of [node.offers || {}].flat()) {
        if (
          !offer ||
          /outofstock|discontinued|soldout/i.test(offer.availability || "")
        )
          continue;
        const price =
          offer.priceCurrency === "INR" && Number(offer.price) > 0
            ? "₹" + offer.price
            : "";
        records.push(clean(node.name + " " + price));
      }
    }
    for (const key of ["@graph", "itemListElement", "item", "mainEntity"])
      visit(node[key], depth + 1);
  }
  $("script[type='application/ld+json']").each((_, node) => {
    try {
      visit(JSON.parse($(node).text()));
    } catch {}
  });
  return records;
}
function productLines(page, item) {
  return [page.title, ...page.text.split(/\s*\|\s*/)]
    .map(clean)
    .filter((line) => line.length <= 380 && matchProduct(item, line));
}
function validateListing(item, page, offer) {
  const lines = productLines(page, item);
  if (
    !lines.length ||
    unavailable.test(offer.fit) ||
    /(?:does not|doesn't|cannot|no evidence|not explicitly|not specific|no specific|unclear whether)/i.test(
      offer.fit,
    )
  )
    return false;
  const priceLine = lines.find((line) => {
    const amounts = line.match(money) || [];
    if (amounts.length !== 1 || amounts[0] !== offer.price || line.length > 220)
      return false;
    const [before, after] = line.split(offer.price);
    if (
      !matchProduct(item, before.slice(-90)) &&
      !matchProduct(item, after.slice(0, 90))
    )
      return false;
    return (
      !/\b(other items|you may also like|related products|recommended products)\b/i.test(
        line,
      ) &&
      !/delivery fee|shipping fee|delivery charge|free shipping|cart total|minimum spend|discount code|MRP.*sale/i.test(
        line,
      )
    );
  });
  offer.proof =
    priceLine ||
    lines.find((line) => !line.match(money)) ||
    lines[0].replace(money, "[price unverified]");
  if (!priceLine) {
    offer.price = "";
    offer.unit = "";
  } else if (!priceLine.toLowerCase().includes(offer.unit.toLowerCase()))
    offer.unit = "";
  return true;
}
module.exports = {
  catalogueOffer,
  tokens,
  matchProduct,
  structuredProducts,
  productLines,
  validateListing,
};
