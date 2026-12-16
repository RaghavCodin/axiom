# Axiom

[Open Axiom](https://axiom-one-rust.vercel.app) to research industrial suppliers or compare quotes you already have.

## Supplier research

Enter one to three products, a location, intended use, quantity, unit and optional INR bounds. All items share the same constraints. Keep the browser tab open for up to five minutes. The browser coordinates four passes per item and stores the latest report locally. Use Finish now for completed passes or Print / PDF to export.

Use the star to shortlist a seller in the current report. The CSV export follows the active filters. A new search replaces the previous report and its shortlist. Re-run older searches to apply the product evidence checks.

The Vercel function uses public search feeds and Gemini-suggested leads. The three discovery passes each try up to 16 distinct domains and ten URLs per domain, including sitemaps. Later passes skip domains already attempted. A small starter directory supplements live discovery for selected markets. Every supplier result still needs source evidence. Coverage is subject to access, time and robots rules. Review searches cover up to three supplier names per item. Source snippets are distinguished from pages read. Missing, blocked and dynamic pages can leave gaps. Text matching checks excerpts against their source, but cannot guarantee that a price applies to the desired variant. Confirm terms in writing.

Requests go to external search providers and Gemini. Keep confidential information out of search fields. Set GEMINI_API_KEY in Vercel, never in browser code. Optional TAVILY_API_KEY enables another search provider. Redeploy after environment changes. For local development use npm ci and vercel dev with Node 22 or newer.

## Compare quotes

This separate calculator ranks suppliers by deadline, delivered cost and speed. The sample bakery needs 240 kg of flour. At three days Kaveri wins at ₹12,400. Change the deadline to five days and Atlas wins at ₹11,830. Prices should include taxes. Pack rounding and minimums apply before adding freight once. Pasted quotes use a browser language model when available or a pattern matcher. Review all fields before saving.
