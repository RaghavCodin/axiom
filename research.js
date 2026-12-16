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
    last = JSON.parse(localStorage.getItem("axiom-report-v2"));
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
        .replace(/kilograms?/g, "kg")
        .replace(/^(\d+)?(?:pieces?|pcs?)(?:pack|box)?$/, "$1piece")
        .replace(/^packof(\d+)$/, "$1piece");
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
  const filters = new Map();
  let displayed = [];
  let currentRun;
  function exportReport() {
    const columns = [
      "Item",
      "Supplier",
      "Location",
      "Listed price",
      "Price unit",
      "Comparison",
      "Business contact",
      "Minimum order",
      "Shipping evidence",
      "Product evidence",
      "Source",
      "Saved",
    ];
    const rows = displayed
      .filter((_, index) => !el('[data-row="' + index + '"]').hidden)
      .map(({ item, row, id }) => [
        item,
        row.company,
        row.location,
        row.price,
        row.unit,
        budget(row, currentRun.brief),
        row.contact,
        row.moq,
        row.shipping,
        row.proof,
        row.url,
        currentRun.saved?.includes(id) ? "Yes" : "",
      ]);
    const cell = (value) =>
      '"' +
      String(value || "")
        .replace(/^\s*[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const csv = [columns, ...rows]
      .map((row) => row.map(cell).join(","))
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "Axiom-suppliers.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function updateFilter(section, filter) {
    filters.set(section.dataset.item, filter);
    for (const button of section.querySelectorAll("[data-filter]"))
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.filter === filter),
      );
    for (const card of section.querySelectorAll(".offer")) {
      card.hidden =
        filter === "saved"
          ? card.querySelector("[data-save]").getAttribute("aria-pressed") !==
            "true"
          : !card.dataset.tags.split(" ").includes(filter);
    }
    const empty = section.querySelector(".emptySaved");
    if (empty) empty.hidden = !!section.querySelector(".offer:not([hidden])");
    el("#download").disabled = !report.querySelector(".offer:not([hidden])");
  }
  function build(run) {
    currentRun = run;
    displayed = [];
    const expanded = [...report.querySelectorAll("details[open]")].map(
      (d) => d.querySelector("summary").textContent,
    );
    const b = run.brief;
    let html =
      '<div class="bar"><h2>Supplier report</h2><div class="exports"><button id="download">↓ CSV</button><button id="print">Print / PDF</button></div></div><p>' +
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
          if (row.reviewOnly) continue;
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
      for (const review of result.batches
        .flatMap((batch) => batch.offers)
        .filter((row) => row.reviewOnly)) {
        for (const row of offers.values())
          if (row.company.toLowerCase() === review.company.toLowerCase()) {
            row.review = review.review;
            row.reviewUrl = review.url;
          }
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
        (s.shipping ? -3 : 0) +
        (local(s) ? 4 : 0) +
        (s.kind === "Page" ? 3 : 0) +
        (s.contact ? 1 : 0) +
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
      const metrics = [
        [count, "Pages read"],
        [companyCount(rows), "Supplier leads"],
        [companyCount(rows.filter(local)), "Local addresses"],
        [companyCount(rows.filter((r) => r.price)), "Listed prices"],
      ];
      html +=
        '<section class="result" data-item="' +
        esc(result.item) +
        '"><h2>' +
        esc(result.item) +
        '</h2><div class="stats">' +
        metrics
          .map(
            ([value, label]) =>
              "<div><strong>" + value + "</strong>" + label + "</div>",
          )
          .join("") +
        "</div>";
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
          '<button data-filter="saved">★ Shortlist</button></div><p class="emptySaved" hidden>Save suppliers using the star beside their name.</p>';
      }
      for (const row of rows) {
        const tags = [
          "all",
          local(row) ? "near" : "",
          comparable(row) ? "priced" : row.price ? "check" : "",
          row.contact ? "contact" : "",
        ].join(" ");
        const id = JSON.stringify([result.item, row.company.toLowerCase()]);
        const index = displayed.push({ item: result.item, row, id }) - 1;
        const saved = run.saved?.includes(id);
        const source = new URL(row.url).hostname.replace(/^www\./, "");
        const reviewSearch =
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(row.company + " " + (row.location || b.location));
        const contactSearch =
          "https://www.google.com/search?q=" +
          encodeURIComponent(
            row.company + " " + b.location + " official sales contact",
          );
        html +=
          '<div class="offer" data-row="' +
          index +
          '" data-tags="' +
          tags +
          '">' +
          '<div class="identity"><button data-save="' +
          index +
          '" aria-label="Shortlist ' +
          esc(row.company) +
          '" aria-pressed="' +
          Boolean(saved) +
          '">' +
          (saved ? "★" : "☆") +
          "</button>" +
          "<div><h3>" +
          esc(row.company) +
          "</h3><p>" +
          esc(row.location || "Address unconfirmed") +
          "</p></div></div>" +
          '<div class="quote"><h3>' +
          esc(
            row.price
              ? row.price + (row.unit ? " · " + row.unit : "")
              : "Request price",
          ) +
          "</h3><p>" +
          esc(row.price ? budget(row, b) : "No supported listing price") +
          "</p></div>" +
          '<div class="wide proof"><span>' +
          esc(
            row.kind === "Page" ? "Product page" : row.kind || "Search excerpt",
          ) +
          "</span> " +
          link(row.url, source) +
          "<p>" +
          esc(row.proof) +
          "</p></div>" +
          (row.shipping
            ? '<div class="wide shipping">' +
              link(row.shippingUrl, "Delivery limits") +
              " · " +
              esc(row.shipping) +
              "</div>"
            : "") +
          '<p class="wide">' +
          esc(row.fit) +
          "</p>" +
          '<div class="facts wide"><div>Business contact<p>' +
          (row.contact
            ? esc(row.contact)
            : link(contactSearch, "Find sales office")) +
          "</p></div>" +
          "<div>Minimum order<p>" +
          esc(row.moq || "Ask supplier") +
          "</p></div><div>Reviews<p>" +
          (row.review
            ? link(row.reviewUrl || row.url, row.review)
            : link(reviewSearch, "Check on Maps")) +
          "</p></div></div>" +
          '<div class="wide tools"><button data-copy="' +
          index +
          '">Copy quote request</button>' +
          [...row.links]
            .filter((url) => url !== row.url)
            .map((url, i) => link(url, "Reference " + (i + 1)))
            .join(" ") +
          "</div></div>";
      }
      const covered = new Set(
        rows.map((row) => new URL(row.url).hostname.replace(/^www\./, "")),
      );
      const prospects = new Map();
      for (const batch of result.batches)
        for (const candidate of batch.prospects || []) {
          if (!covered.has(candidate.host) && !prospects.has(candidate.host))
            prospects.set(candidate.host, candidate);
        }
      if (prospects.size) {
        html +=
          '<details class="prospects" open><summary>More product pages to check · ' +
          prospects.size +
          '</summary><p>These pages mention the product. Confirm the seller and supply terms before comparing.</p><div class="prospectGrid">';
        for (const lead of prospects.values()) {
          html +=
            "<div>" +
            link(lead.url, lead.host) +
            "<p>" +
            esc(lead.proof) +
            "</p>" +
            (lead.contact ? link(lead.contact, "Contact page") : "") +
            "</div>";
        }
        html += "</div></details>";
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
    el("#download").onclick = exportReport;
    for (const section of report.querySelectorAll(".result"))
      updateFilter(section, filters.get(section.dataset.item) || "all");
    for (const details of report.querySelectorAll("details"))
      details.open = expanded.includes(
        details.querySelector("summary").textContent,
      );
  }
  report.addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    const section = button?.closest(".result");
    if (!section) return;
    const controls = button.dataset;
    if (controls.filter) updateFilter(section, controls.filter);
    if (controls.save !== undefined) {
      const id = displayed[controls.save].id;
      const chosen = new Set(currentRun.saved || []);
      if (chosen.has(id)) chosen.delete(id);
      else chosen.add(id);
      currentRun.saved = [...chosen];
      for (const option of section.querySelectorAll("[data-save]")) {
        const selected = chosen.has(displayed[option.dataset.save].id);
        option.textContent = selected ? "★" : "☆";
        option.setAttribute("aria-pressed", String(selected));
      }
      updateFilter(section, filters.get(section.dataset.item));
      try {
        localStorage.setItem("axiom-report-v2", JSON.stringify(currentRun));
      } catch {
        el("#progress").textContent = "Shortlist available in this tab only.";
      }
    }
    if (controls.copy !== undefined) {
      const draft = section.querySelector("details:last-child");
      try {
        await navigator.clipboard.writeText(
          draft.querySelector("p").textContent,
        );
        button.textContent = "Copied";
        setTimeout(() => (button.textContent = "Copy quote request"), 1800);
      } catch {
        draft.open = true;
        draft.scrollIntoView({ block: "nearest" });
      }
    }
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
    filters.clear();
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
    progress.classList.add("working");
    progress.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const save = () => {
      build(run);
      try {
        localStorage.setItem("axiom-report-v2", JSON.stringify(run));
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
      progress.classList.remove("working");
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
