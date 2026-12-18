# CrossX Arbitrage Scanner upgrade

## Files
- `index.html` — scanner UI and client-side market/depth filtering.
- `api/networks.js` — Vercel serverless endpoint for deposit/withdraw network status.

## Deploy to Vercel
Upload the complete project structure to your GitHub repository, keeping `api/networks.js` inside the `api` folder and `index.html` at the repository root. Import/redeploy the repository in Vercel.

## Required Vercel Environment Variables
Add these in Vercel → Project → Settings → Environment Variables, then redeploy:

- `BINANCE_API_KEY`
- `BINANCE_API_SECRET`
- `MEXC_API_KEY`
- `MEXC_API_SECRET`

Create API keys with read-only wallet/asset permissions needed to read coin/network status. Do NOT enable spot trading, futures, transfers, or withdrawals. If the exchange UI cannot provide a narrowly scoped read-only wallet permission, do not grant broader permissions just for this scanner.

The keys remain server-side in Vercel. Never paste keys into `index.html`, GitHub source, or chat.

## Exchange API notes
- Binance wallet coin configuration is a signed USER_DATA endpoint.
- MEXC coin configuration is a signed wallet configuration endpoint; its documented permission is `SPOT_WITHDRAW_READ` (read status only, not permission to submit a withdrawal).
- WEEX `/api/v3/coins` and Bitget `/api/v3/market/coins` are queried publicly.
- If an exchange changes its API response or access policy, that exchange's status feed will show an error and opportunities needing that data will be hidden.

## Safety and interpretation
- $50,000 24h quote-volume minimum is checked on each leg separately.
- Same-network check is conservative. It compares normalized network labels; different labels for equivalent chains may be excluded rather than guessed.
- Depth checks request order books and require enough displayed levels for the selected USDT amount. This does not guarantee fills or account-specific availability.
- The current UI estimates fees using the fee value entered by the user and subtracts a withdrawal fee where returned. Withdrawal fees are denominated in the coin and converted using the buy-side price; this is an approximation.
- No trade execution or withdrawal action exists in this project.
- Always confirm deposit/withdrawal status, exact chain, contract address, minimum deposit, memo/tag, and withdrawal fee in both exchange apps immediately before sending funds.

## Important implementation caveat
The public market-data endpoint formats can vary by exchange and product version. Verify all four feeds in the status panel after deployment. The scanner intentionally fails closed: if it cannot verify transfer status or order-book depth, it will not display that route.
