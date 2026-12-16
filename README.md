# Axiom

Compare supplier quotes for a single item by delivered cost in INR. Open index.html in a browser or serve the directory with python -m http.server 8000.

## Try the sample

A bakery needs 240 kg of bread flour. At three days, Kaveri wins at ₹12,400. Change the deadline to five days and Atlas becomes eligible at ₹11,830. Use View calculation to inspect the decision.

## How it works

Axiom rounds required quantities up to whole packs, applies pack minimums, adds freight once and sorts on-time offers by total cost, then speed. Enter tax-inclusive prices. The comparison assumes a single supplier and one delivery.

Paste a single quote such as “Kaveri Foods, 25 kg per pack, ₹1240 per pack, free delivery, 3 days, minimum 1 pack”. Extraction uses the browser LanguageModel API when an on-device model is available and a pattern matcher otherwise. Check fields before saving. Ranking uses integer paise and grams.

This prototype stores one request in browser local storage. Sample suppliers are fictional. No account, API key, external model service or ordering integration is required. The interface loads DM Sans from Google Fonts.
