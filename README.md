# Flip Calculator

Phone calculator for Jason and Sun: how much to bid on Card Hobby (USD), what cash to offer at a card show, and what to list a card for in Australia. Built for one-handed use, with big buttons and live results as you type.

**Live site:** https://jasondbzlegends-lab.github.io/flip-calc/

## Add to the home screen

Open the live site on your phone, then:

- **iPhone (Safari):** tap Share → **Add to Home Screen** → Add.
- **Android (Chrome):** tap the menu (⋮) → **Add to Home screen** or **Install app**.

After the first load, the app keeps working offline (handy at card shows). It uses the last saved FX rate until a live rate can be fetched again.

## Tabs

1. **Max Bid** — CardLadder comps in AUD, Card Hobby shipping and fees, max USD bid.
2. **Sell** — list prices by platform for a paid cost, target profit and target ROI.
3. **Show** — cash offer at an in-person show, with no Card Hobby costs.
4. **Hot** — public player list loaded from the daily gist, with an offline copy and the repo fallback.
5. **History** — saved Max Bid checks (last 50) and CSV export.
6. **Settings** — theme, haptics, FX, Card Hobby costs, target profit %, min profit, flaw discount, platform fees.

## Tests

```bash
node tests/math.test.js
node tests/share.test.js
node tests/tools.test.js
node tests/feed.test.js
node tests/hotlist.test.js
node tests/cotd.test.js
```

## GitHub Pages

The workflow deploys on push to `main`. If the site is not live yet, the repo owner should open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.

Live site: https://jasondbzlegends-lab.github.io/flip-calc/
