import { tokenId, USDC_BASE, USDC_ETHEREUM, type Token } from "./tokens";

// Never exchange two prices based on their symbols. Suppress conflicting
// observations and wait for the next catalog refresh.
export function catalogPrices(tokens: Token[]) {
  const prices = new Map<string, number>();
  for (const token of tokens) {
    const price = token.priceUsd;
    if (price != null && Number.isFinite(price) && price > 0) prices.set(tokenId(token),price);
  }
  for (const [id,usdc,weth] of [
    [1, USDC_ETHEREUM, "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"],
    [8453, USDC_BASE, "0x4200000000000000000000000000000000000006"],
  ] as const) {
    const native = id+":native";
    const wrapped = id+":"+weth;
    const stable = id+":"+usdc.toLowerCase();
    const usd = prices.get(stable);
    const eth = prices.get(native);
    const w = prices.get(wrapped);
    if (usd != null && usd > 2) prices.delete(stable);
    if (eth != null && (eth <= 2 || (w && Math.abs(eth/w-1)>0.1))) prices.delete(native);
    if (w != null && (w <= 2 || (eth && eth > 2 && Math.abs(eth/w-1)>0.1))) prices.delete(wrapped);
  }
  return prices;
}
