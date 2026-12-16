const $ = (selector) => document.querySelector(selector);
const sample = {
  item: "Bread flour",
  quantity: 240,
  deadline: 3,
  demo: true,
  quotes: [
    {
      name: "Marina Mills",
      pack: 10,
      price: 510,
      freight: 350,
      days: 2,
      min: 1,
    },
    {
      name: "Kaveri Foods",
      pack: 25,
      price: 1240,
      freight: 0,
      days: 3,
      min: 1,
    },
    {
      name: "Atlas Grains",
      pack: 20,
      price: 965,
      freight: 250,
      days: 5,
      min: 1,
    },
    {
      name: "Deccan Supply",
      pack: 15,
      price: 825,
      freight: 240,
      days: 1,
      min: 1,
    },
  ],
};
let request = structuredClone(sample);
try {
  request = JSON.parse(localStorage.getItem("axiom-v1")) || request;
} catch {}
const money = (paise) =>
  "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const days = (n) => (n === 1 ? "1 day" : n + " days");
const escapeText = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function rank({ quotes, quantity, deadline }) {
  return quotes
    .map((q, index) => {
      const packs = Math.max(
        q.min,
        Math.ceil(Math.round(quantity * 1000) / Math.round(q.pack * 1000)),
      );
      const total =
        packs * Math.round(q.price * 100) + Math.round(q.freight * 100);
      return { ...q, index, packs, total, late: q.days > deadline };
    })
    .sort(
      (a, b) =>
        Number(a.late) - Number(b.late) || a.total - b.total || a.days - b.days,
    );
}
function render() {
  const rows = rank(request);
  const [best, second] = rows.filter((q) => !q.late);
  $("#mode").textContent =
    (request.demo ? "Sample request" : "Purchase request") +
    "  ·  Within " +
    days(request.deadline);
  $("#title").textContent = request.item + " · " + request.quantity + " kg";
  $("#count").textContent = rows.length;
  $(".summary").innerHTML = best
    ? `
    <small>✦ &nbsp; Best delivered price</small><div class="total">${money(best.total)}</div>
    <p><strong style="display:inline;font-size:17px;letter-spacing:0">${escapeText(best.name)}</strong> &nbsp;·&nbsp; ${best.packs} × ${best.pack} kg &nbsp;·&nbsp; ${days(best.days)}</p>
    <p>${second ? (second.total === best.total ? "Tied on price with the next eligible quote." : "Save " + money(second.total - best.total) + " over the next on-time quote.") : "Only one supplier meets the deadline."}</p>
    <button id="explain">View calculation &nbsp; ↗</button>`
    : '<small>Recommendation</small><h2 style="margin:24px 0">' +
      (rows.length
        ? "No quote meets the deadline"
        : "Add your first supplier") +
      '</h2><button id="resolve">' +
      (rows.length ? "Edit request" : "Add quote") +
      "</button>";
  if (best)
    $("#explain").onclick = () => {
      const weight = +(best.packs * best.pack).toFixed(3);
      info("Why " + best.name + "?", [
        "You need " +
          request.quantity +
          " kg. With a minimum of " +
          best.min +
          " pack(s), buy " +
          best.packs +
          " × " +
          best.pack +
          " kg = " +
          weight +
          " kg.",
        best.packs +
          " × " +
          money(Math.round(best.price * 100)) +
          " + " +
          money(Math.round(best.freight * 100)) +
          " freight = " +
          money(best.total) +
          ".",
        ...rows
          .slice(1)
          .map(
            (q) =>
              q.name +
              " · " +
              money(q.total) +
              " · " +
              (q.late
                ? "Misses the deadline by " + days(q.days - request.deadline)
                : q.total === best.total
                  ? "Same delivered cost"
                  : money(q.total - best.total) + " more"),
          ),
      ]);
    };
  else
    $("#resolve").onclick = () => (rows.length ? editRequest() : editQuote());
  $("#export").disabled = !rows.length;
  const max = Math.max(...rows.map((q) => q.total));
  $("#list").innerHTML =
    '<div class="row labels"><div>Supplier</div><div>Pack price</div><div>Freight</div><div>Delivery</div><div>Delivered cost</div></div>' +
    rows
      .map(
        (q) => `<div class="row ${q === best ? "winner" : ""}">
    <div class="name"><span class="avatar">${escapeText(
      q.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase(),
    )}</span>
    <div>${escapeText(q.name)}<em class="${q.late ? "late" : "best"}">${q === best ? "✓ Recommended" : q.late ? "After deadline" : "On time"}</em></div></div>
    <div>${money(Math.round(q.price * 100))}<em>per ${q.pack} kg</em></div>
    <div>${q.freight ? money(Math.round(q.freight * 100)) : "Free"}</div><div>${days(q.days)}</div>
    <div class="price">${money(q.total)}<div class="track"><div style="width:${(100 * q.total) / max}%"></div></div></div>
    <button data-index="${q.index}" aria-label="Edit ${escapeText(q.name)}">✎</button></div>`,
      )
      .join("");
  document
    .querySelectorAll("[data-index]")
    .forEach(
      (btn) => (btn.onclick = () => editQuote(Number(btn.dataset.index))),
    );
  draw();
}
function draw() {
  const canvas = $("canvas");
  const { clientWidth: w, clientHeight: h } = canvas;
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const gradient = ctx.createLinearGradient(w * 0.33, 0, w, 0);
  gradient.addColorStop(0, "#8754ff00");
  gradient.addColorStop(0.42, "#926bff88");
  gradient.addColorStop(0.76, "#dfcaffcc");
  gradient.addColorStop(1, "#9164ff99");
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 0.85;
  for (let line = 0; line < 88; line++) {
    const t = line / 87;
    ctx.beginPath();
    for (let i = 0; i <= 420; i++) {
      const x = i / 420;
      const y =
        0.66 +
        0.27 * Math.sin(6 * x + 1.9 * t) +
        0.19 * Math.sin(10 * x - 2 * t) +
        0.32 * t -
        0.4 * x;
      ctx.lineTo(w * (0.32 + 0.68 * x), y * h);
    }
    ctx.stroke();
  }
}
const dialog = $("dialog");
const form = $("#form");
function openDialog(title, body, submit, remove) {
  $("#modalTitle").textContent = title;
  $("#fields").innerHTML = body;
  $("#save").textContent = submit ? "Save changes" : "Done";
  $("#remove").hidden = !remove;
  $("#remove").onclick = remove || null;
  form.onsubmit = (e) => {
    e.preventDefault();
    if (submit) {
      submit(Object.fromEntries(new FormData(form)));
      persist();
    }
    dialog.close();
  };
  dialog.showModal();
}
function persist() {
  request.demo = false;
  try {
    localStorage.setItem("axiom-v1", JSON.stringify(request));
  } catch {
    $("footer").firstChild.textContent = "Storage unavailable · Session only";
  }
  render();
}
function info(title, lines) {
  openDialog(
    title,
    lines.map((line) => "<p>" + escapeText(line) + "</p>").join(""),
  );
}
function field(label, key, value = "", step, max = 100000) {
  const attrs = step
    ? 'type="number" min="' +
      (key === "freight" ? 0 : step) +
      '" max="' +
      max +
      '" step="' +
      step +
      '"'
    : 'maxlength="55" pattern=".*\\S.*"';
  return `<label class="${step ? "" : "wide"}">${label}<input required name="${key}" ${attrs} value="${escapeText(value)}"></label>`;
}
function editRequest() {
  openDialog(
    "Edit request",
    field("Item", "item", request.item) +
      field("Required kg", "quantity", request.quantity, 0.001, 10000) +
      field("Deadline in days", "deadline", request.deadline, 1, 365) +
      '<label class="wide"><input style="width:auto;display:inline" type="checkbox" name="clear"> Start fresh with no quotes</label>',
    (data) => {
      request.item = data.item.trim();
      request.quantity = Number(data.quantity);
      request.deadline = Number(data.deadline);
      if (data.clear) request.quotes = [];
    },
  );
}
function editQuote(index) {
  const q = request.quotes[index] || {};
  const importer =
    '<details><summary>Paste supplier terms</summary><textarea aria-label="Supplier quote" placeholder="Kaveri Foods, 25 kg per pack, ₹1240 per pack, free delivery, 3 days, minimum 1 pack"></textarea><button type="button" id="read">Extract terms</button><p id="note" role="status"></p></details>';
  openDialog(
    q.name ? "Edit supplier" : "Add supplier",
    importer +
      field("Supplier", "name", q.name) +
      field("Pack size (kg)", "pack", q.pack, 0.001) +
      field("Price per pack (₹)", "price", q.price, 0.01) +
      field("Total freight (₹)", "freight", q.freight, 0.01) +
      field("Delivery days", "days", q.days, 1, 365) +
      field("Minimum packs", "min", q.min ?? 1, 1),
    (data) => {
      const quote = { name: data.name.trim() };
      for (const key of ["price", "pack", "freight", "days", "min"])
        quote[key] = Number(data[key]);
      request.quotes[index ?? request.quotes.length] = quote;
    },
    q.name
      ? () => {
          if (confirm("Remove " + q.name + "?")) {
            request.quotes.splice(index, 1);
            persist();
            dialog.close();
          }
        }
      : null,
  );
  $("#read").onclick = parseQuote;
}
async function parseQuote() {
  const raw = $("textarea").value.trim();
  if (!raw) return;
  const button = $("#read");
  const note = $("#note");
  button.disabled = true;
  note.textContent = "Reading terms…";
  const text = raw.replace(/(\d),(?=\d{3}\b)/g, "$1");
  let data = {
    name: text.split(/[,;\n]/)[0].trim(),
    pack: text.match(/([\d.]+)\s*kg/i)?.[1],
    price: text.match(/(?:₹|INR|Rs\.?)\s*([\d.]+)/i)?.[1],
    freight: /free (delivery|freight|shipping)/i.test(text)
      ? 0
      : text.match(
          /(?:delivery|freight|shipping)\s*[:=]?\s*(?:₹|INR|Rs\.?)\s*([\d.]+)/i,
        )?.[1],
    days: text.match(/(\d+)\s*days?/i)?.[1],
    min: text.match(/(?:minimum|min|moq)\s*[:=]?\s*(\d+)\s*packs?/i)?.[1],
  };
  let method = "Pattern match";
  if (window.LanguageModel) {
    let session;
    try {
      if ((await LanguageModel.availability()) === "available") {
        session = await LanguageModel.create();
        const result = await session.prompt(
          "Extract one supplier quote as JSON only. Keys name, pack (kg), price (INR per pack), freight (total INR), days (delivery), min (minimum packs). Use null for missing values. Quote data: " +
            raw,
        );
        const parsed = JSON.parse(result);
        if (parsed && typeof parsed === "object") {
          data = parsed;
          method = "On-device AI";
        }
      }
    } catch {
    } finally {
      session?.destroy();
    }
  }
  if (!button.isConnected) return;
  for (const key of ["name", "pack", "price", "freight", "days", "min"]) {
    form.elements.namedItem(key).value = data[key] ?? "";
  }
  note.textContent =
    method + " · Review every value and fill missing fields before saving.";
  button.disabled = false;
}
$("#close").onclick = () => dialog.close();
$("#edit").onclick = editRequest;
$("#add").onclick = () => editQuote();
$("#reset").onclick = () => {
  if (
    !request.demo &&
    !confirm("Replace this request and all quotes with the sample?")
  )
    return;
  request = structuredClone(sample);
  try {
    localStorage.removeItem("axiom-v1");
  } catch {}
  render();
};
$("#why").onclick = () =>
  info("How ranking works", [
    "Axiom compares one supplier at a time. It rounds up to whole packs, respects minimum orders and adds freight once. Enter tax-inclusive prices.",
    "On-time quotes come first, then the lowest total and then faster delivery. Late quotes stay visible for comparison.",
    "Pasted quotes use an available on-device language model or a pattern matcher. Review all extracted terms. No orders are sent.",
  ]);
$("#export").onclick = () => {
  const rows = rank(request).map((q) => [
    request.item,
    request.quantity,
    request.deadline,
    q.name,
    q.pack,
    q.price,
    q.min,
    q.packs,
    q.freight,
    q.days,
    q.total / 100,
    q.late ? "Late" : "Eligible",
  ]);
  rows.unshift([
    "Item",
    "Required kg",
    "Deadline days",
    "Supplier",
    "Pack kg",
    "INR per pack",
    "Minimum packs",
    "Packs",
    "Freight INR",
    "Delivery days",
    "Total INR",
    "Status",
  ]);
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const cell = String(value)
            .replace(/^[\s]*[=+@-]/, "'$&")
            .replaceAll('"', '""');
          return '"' + cell + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv" }),
  );
  link.download = "axiom-comparison.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
window.addEventListener("resize", draw);
render();
