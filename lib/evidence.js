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
  tokens,
  matchProduct,
  structuredProducts,
  productLines,
  validateListing,
};
