(() => {
  const el = (selector) => document.querySelector(selector);
  const esc = escapeText;
  const brief = el("#brief");
  function updateQuantity() {
    const kind = el("#measure").value;
    const packaged = ["bag", "box", "drum", "roll", "pack", "carton"].includes(
      kind,
    );
    const quantity = brief.elements.quantity;
    const size = el("#packSize");
    const weight = el("#weight").value;
    const custom = el("#custom");
    const whole = packaged || kind === "piece";
    quantity.step = quantity.min = whole ? "1" : "0.001";
    size.required = packaged;
    size.disabled = !packaged;
    custom.required = kind === "other";
    el("#sizeField").hidden = el("#weightField").hidden = !packaged;
    el("#customField").hidden = kind !== "other";
    el("#sizeLabel").textContent = "Size per " + kind;
    const unit = packaged
      ? [size.value, weight, kind].join(" ")
      : kind === "other"
        ? custom.value.trim()
        : kind;
    brief.elements.unit.value = unit;
    const basis = packaged && !size.value ? kind : unit || "unit";
    el("#minimum").textContent = "Min ₹ per " + basis;
    el("#maximum").textContent = "Max ₹ per " + basis;
    const count = Number(quantity.value);
    const plural = count === 1 ? "" : kind === "box" ? "es" : "s";
    let summary =
      quantity.value +
      " " +
      unit +
      (kind === "piece" || kind === "tonne" ? plural : "");
    if (packaged) {
      const total = Number(
        (count * Number(size.value)).toFixed(6),
      ).toLocaleString("en-IN", { maximumFractionDigits: 6 });
      summary =
        quantity.value +
        " " +
        kind +
        plural +
        " × " +
        size.value +
        " " +
        weight +
        " = " +
        total +
        " " +
        weight;
    }
    el("#quantitySummary").textContent =
      !quantity.value || !unit
        ? "Enter your quantity and unit"
        : packaged && !size.value
          ? "Enter the size of one " + kind
          : summary;
  }
  brief.addEventListener("input", updateQuantity);
  updateQuantity();
  const report = el("#report");
  let active, last;
  function theme(dark) {
    document.documentElement.classList.toggle("dark", dark);
    el("#theme").textContent = dark ? "☀" : "☾";
    el("#theme").setAttribute("aria-pressed", String(dark));
    try {
      localStorage.setItem("axiom-theme", dark ? "dark" : "light");
    } catch {}
  }
  try {
    theme((localStorage.getItem("axiom-theme") || "dark") === "dark");
    last = JSON.parse(localStorage.getItem("axiom-report"));
  } catch {
    theme(true);
  }
  el("#theme").onclick = () =>
    theme(!document.documentElement.classList.contains("dark"));
  function tab(manual) {
    for (const id of ["manual", "add", "reset"]) el("#" + id).hidden = !manual;
    el("#research").hidden = manual;
    el("#finder").classList.toggle("selected", !manual);
    el("#compare").classList.toggle("selected", manual);
    if (manual) render();
  }
  el("#compare").onclick = () => tab(true);
  el("#finder").onclick = () => tab(false);
  tab(false);
  function link(url, label) {
    try {
      if (new URL(url).protocol !== "https:") return "";
    } catch {
      return "";
    }
    return (
      '<a target="_blank" rel="noopener noreferrer" href="' +
      esc(url) +
      '">' +
      esc(label) +
      " ↗</a>"
    );
  }
  function budget(row, b) {
    if (!row.price) return "";
    const normalizeUnit = (value) =>
      value
        .toLowerCase()
        .trim()
        .replace(/^(per\s+|\/\s*)/, "")
        .replace(/\s+/g, "")
        .replace(/kilograms?$/, "kg")
        .replace(/^(pieces?|pcs?)$/, "piece");
    const amount = row.price
      .replaceAll(",", "")
      .match(/^(?:₹|INR|Rs\.?)\s*(\d+(?:\.\d+)?)$/i);
    if (!amount || normalizeUnit(row.unit) !== normalizeUnit(b.unit))
      return "Check price basis";
    if (!b.min && !b.max) return "Unit matches";
    if ((b.min && +amount[1] < +b.min) || (b.max && +amount[1] > +b.max))
      return "Outside range";
    return "Within range";
  }
  function build(run) {
    const b = run.brief;
    let html =
      '<div class="bar"><h2>Supplier report</h2><button id="print">Print / PDF</button></div><p>' +
      esc(new Date(run.date).toLocaleString()) +
      " · " +
      esc(run.status) +
      " · " +
      esc(b.location) +
      " · " +
      esc(b.summary || b.quantity + " × " + b.unit) +
      " per item</p><p>" +
      esc(b.use) +
      " · ₹" +
      esc(b.min || "0") +
      " – " +
      esc(b.max ? "₹" + b.max : "open") +
      " per " +
      esc(b.unit) +
      "</p>";
    const warnings = new Set();
    for (const result of run.results) {
      const sources = new Map(),
        offers = new Map();
      for (const batch of result.batches) {
        for (const source of batch.sources)
          if (!sources.has(source.url) || source.kind === "Page")
            sources.set(source.url, source);
        for (const row of batch.offers) {
          const key = [
            row.company.toLowerCase().trim(),
            row.price,
            row.unit,
            row.moq,
          ].join("|");
          const previous = offers.get(key);
          const entry = previous || { ...row, links: new Set(), contact: "" };
          entry.links.add(row.url);
          for (const url of row.links || []) entry.links.add(url);
          if (!entry.contact && /@|\d{4}|https:/i.test(row.contact))
            entry.contact = row.contact;
          if (!entry.location) entry.location = row.location;
          if (!entry.review) entry.review = row.review;
          offers.set(key, entry);
        }
        batch.warnings.forEach((w) => warnings.add(w));
      }
      const local = (s) =>
        b.location.toLowerCase().split(",")[0].trim() &&
        s.location.toLowerCase().includes(
          b.location
            .toLowerCase()
            .split(",")[0]
            .trim()
            .replace(/\s+(tn|tamil nadu|india|ka|mh)$/, ""),
        );
      const score = (s) =>
        (local(s) ? 4 : 0) +
        (budget(s, b) === "Within range"
          ? 3
          : budget(s, b) === "Outside range"
            ? -4
            : 0) +
        (s.price ? 1 : 0);
      const all = [...offers.values()];
      const rows = all
        .filter((row) => {
          if (row.price) return true;
          const priced = all.filter(
            (other) =>
              other.price &&
              other.company.toLowerCase() === row.company.toLowerCase(),
          );
          for (const other of priced) {
            other.contact ||= row.contact;
            other.review ||= row.review;
            for (const url of row.links) other.links.add(url);
          }
          return !priced.length;
        })
        .sort((a, c) => score(c) - score(a));
      const companyCount = (list) =>
        new Set(list.map((row) => row.company.toLowerCase())).size;
      const count = [...sources.values()].filter(
        (s) => s.kind === "Page",
      ).length;
      html +=
        '<section class="result"><small>' +
        count +
        " pages read · " +
        (sources.size - count) +
        " excerpts · " +
        companyCount(rows) +
        (companyCount(rows) === 1 ? " supplier · " : " suppliers · ") +
        companyCount(rows.filter((r) => r.price)) +
        " with prices</small><h2>" +
        esc(result.item) +
        "</h2>";
      if (!rows.length)
        html +=
          "<p>No supplier details confirmed yet. Check the source log for potential leads.</p>";
      const comparable = (r) => r.price && budget(r, b) !== "Check price basis";
      if (!rows.some((r) => local(r) && comparable(r)))
        html +=
          "<p>No local price confirmed for this unit. " +
          link(
            "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(result.item + " suppliers " + b.location),
            "Explore nearby dealers",
          ) +
          "</p>";
      if (rows.length) {
        const options = [
          ["all", "All", rows],
          ["near", "Local", rows.filter(local)],
          ["priced", "Matching unit", rows.filter(comparable)],
          [
            "check",
            "Check unit",
            rows.filter((r) => r.price && !comparable(r)),
          ],
          ["contact", "With contacts", rows.filter((r) => r.contact)],
        ];
        html +=
          '<div class="filters">' +
          options
            .map(
              ([id, label, matches]) =>
                '<button data-filter="' +
                id +
                '" aria-pressed="' +
                (id === "all") +
                '" ' +
                (!matches.length ? "disabled" : "") +
                ">" +
                label +
                " · " +
                companyCount(matches) +
                "</button>",
            )
            .join("") +
          "</div>";
      }
      for (const row of rows) {
        const tags = [
          "all",
          local(row) ? "near" : "",
          comparable(row) ? "priced" : row.price ? "check" : "",
          row.contact ? "contact" : "",
        ].join(" ");
        html +=
          '<div class="offer" data-tags="' +
          tags +
          '"><div><h3>' +
          esc(row.company) +
          "</h3><p>" +
          esc(row.location || "Location unconfirmed") +
          "</p></div><div><h3>" +
          esc(row.price ? row.price + " " + row.unit : "Request price") +
          "</h3><p>" +
          esc(row.price ? budget(row, b) : "Written quote needed") +
          '</p></div><p class="wide">' +
          esc(row.fit) +
          "</p><p>Business contact · " +
          (row.contact
            ? esc(row.contact)
            : link(
                "https://www.google.com/search?q=" +
                  encodeURIComponent(
                    row.company + " " + b.location + " official sales contact",
                  ),
                "Find sales office",
              )) +
          "</p><p>Minimum order · " +
          esc(row.moq || "Ask supplier") +
          "</p><p>Reviews · " +
          esc(row.review || "Unverified") +
          "</p>" +
          "<div>" +
          [...row.links]
            .map((url, i) => link(url, "Source " + (i + 1)))
            .join(" · ") +
          "</div>" +
          link(
            "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(
                row.company + " " + (row.location || b.location),
              ),
            "Check Maps reviews",
          ) +
          "</div>";
      }
      html +=
        "<details><summary>Sources and search terms (" +
        sources.size +
        ")</summary>";
      for (const batch of result.batches) {
        html += "<p>" + esc(batch.query) + "</p>";
        if (batch.unread?.length)
          html +=
            "<p>Could not read · " + esc(batch.unread.join(", ")) + "</p>";
      }
      for (const source of sources.values())
        html +=
          '<div class="source">' +
          link(source.url, source.title || source.url) +
          "<p>" +
          esc(source.kind + " · " + source.text.slice(0, 460)) +
          "</p></div>";
      html +=
        "</details><details><summary>Request a written quote</summary><p>" +
        esc(
          "Please quote " +
            (b.summary || b.quantity + " × " + b.unit) +
            " of " +
            result.item +
            " for " +
            b.use +
            ", delivered to " +
            b.location +
            ". Please include specification, minimum order, GST, freight, lead time, payment terms, quote validity and relevant test certificates.",
        ) +
        "</p></details></section>";
    }
    html +=
      "<p>Public listings are indicative. Confirm specifications, taxes, shipping and availability in writing. Review scores apply only to the linked business profile.</p>";
    for (const message of warnings)
      html += '<p class="warning">' + esc(message) + "</p>";
    report.innerHTML = html;
    el("#print").onclick = () => window.print();
  }
  report.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-filter]");
    if (!button) return;
    const section = button.closest(".result");
    for (const option of section.querySelectorAll("[data-filter]"))
      option.setAttribute("aria-pressed", String(button === option));
    for (const offer of section.querySelectorAll(".offer"))
      offer.hidden = !offer.dataset.tags
        .split(" ")
        .includes(button.dataset.filter);
  });
  if (last) build(last);
  el("#stop").onclick = () => active?.abort();
  brief.onsubmit = async (e) => {
    e.preventDefault();
    if (active) return;
    updateQuantity();
    const b = Object.fromEntries(new FormData(brief));
    b.summary = el("#quantitySummary").textContent;
    const items = [
      ...new Set(
        b.items
          .split(/\n/)
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    ];
    const progress = el("#progress");
    if (
      !items.length ||
      items.length > 3 ||
      items.some((v) => v.length > 120) ||
      !b.location.trim() ||
      !b.use.trim() ||
      !b.unit.trim() ||
      (b.max && +b.max < +b.min)
    ) {
      progress.textContent =
        "Check the price range and enter one to three items (120 characters each), a location, unit and intended use.";
      return;
    }
    if (/^\d+(\.\d+)?$/.test(b.unit.trim())) {
      progress.textContent =
        "Add the unit after the number, for example 50 kg bag, 5 L drum or 100 m roll.";
      brief.elements.unit.focus();
      return;
    }
    delete b.items;
    const run = {
      brief: b,
      date: Date.now(),
      status: "In progress",
      results: items.map((item) => ({ item, batches: [] })),
    };
    active = new AbortController();
    const timeout = setTimeout(() => active.abort(), 300000);
    el("#start").hidden = true;
    el("#stop").hidden = false;
    for (const field of brief.querySelectorAll("input,textarea,select"))
      field.disabled = true;
    report.innerHTML = "";
    let stage = "",
      completed = 0;
    const tick = () => {
      progress.textContent =
        stage +
        " · " +
        completed +
        "/" +
        items.length * 4 +
        " checks · " +
        Math.floor((Date.now() - run.date) / 1000) +
        "s elapsed";
    };
    const timer = setInterval(tick, 1000);
    const save = () => {
      build(run);
      try {
        localStorage.setItem("axiom-report", JSON.stringify(run));
      } catch {
        progress.textContent += " · Local save unavailable";
      }
    };
    try {
      for (let round = 0; round < 4; round++) {
        for (const result of run.results) {
          if (active.signal.aborted || Date.now() - run.date >= 300000) break;
          stage =
            [
              "Finding suppliers",
              "Checking business fit",
              "Comparing prices",
              "Looking for independent reviews",
            ][round] +
            " · " +
            result.item;
          tick();
          const company = [
            ...new Set(
              result.batches.flatMap((r) => r.offers).map((o) => o.company),
            ),
          ]
            .slice(0, 3)
            .join("|");
          try {
            const response = await fetch("/api/research", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...b,
                item: result.item,
                round,
                company,
                excluded: result.batches.flatMap((r) => r.domains || []),
              }),
              signal: active.signal,
            });
            if (!response.ok)
              throw Error("Search request failed (" + response.status + ")");
            result.batches.push(await response.json());
          } catch (err) {
            if (active.signal.aborted) break;
            result.batches.push({
              query: stage,
              sources: [],
              offers: [],
              warnings: [err.message],
            });
          }
          completed++;
          save();
        }
      }
    } finally {
      clearTimeout(timeout);
      clearInterval(timer);
      run.status =
        completed === items.length * 4 ? "Search finished" : "Partial report";
      stage = run.status;
      tick();
      active = null;
      el("#start").hidden = false;
      el("#stop").hidden = true;
      for (const field of brief.querySelectorAll("input,textarea,select"))
        field.disabled = false;
      updateQuantity();
      save();
    }
  };
})();
