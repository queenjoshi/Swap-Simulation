"use client";
import { QuoteDetailsRows } from "@/components/QuoteDetails";
import { SlippageSettings } from "@/components/SlippageSettings";
import { PriceResponse, QuoteResponse } from "@/lib/quote";
import { Token } from "@/lib/tokens";

export function SwapShowMore({
  feeAmount,
  slippageBps,
  onSlippageChange,
  quote,
  price,
  sellToken,
  buyToken,
  sellDecimals,
  buyDecimals,
  isQuoting,
  nativeUsdPrice,
  nativeSymbol,
}: {
  feeAmount: string | null;
  slippageBps: number;
  onSlippageChange: (bps: number) => void;
  quote: QuoteResponse | null;
  price: PriceResponse | null;
  sellToken: Token;
  buyToken: Token;
  sellDecimals: number | null;
  buyDecimals: number | null;
  isQuoting: boolean;
  nativeUsdPrice?: number | null;
  nativeSymbol?: string;
}) {
  return (
    <details className="group hoj-panel rounded-2xl">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-[11px] uppercase tracking-[0.16em] text-white/55 [&::-webkit-details-marker]:hidden">
        <span>Quote details &amp; slippage</span>
        <span className="text-white/40 transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="space-y-4 border-t border-white/10 px-4 py-3">
        <SlippageSettings embedded slippageBps={slippageBps} onChange={onSlippageChange} />
        <div className="border-t border-white/10 pt-3">
          <div className="mb-2 text-[11px] uppercase tracking-[0.16em] text-white/50">Quote details</div>
          <QuoteDetailsRows
            feeAmount={feeAmount}
            quote={quote}
            price={price}
            sellToken={sellToken}
            buyToken={buyToken}
            sellDecimals={sellDecimals}
            buyDecimals={buyDecimals}
            isQuoting={isQuoting}
            nativeUsdPrice={nativeUsdPrice}
            nativeSymbol={nativeSymbol}
          />
        </div>
        <p className="text-[11px] text-white/40">
          {isQuoting || !(quote ?? price) ? "Check the fee destination on the current quote before signing."
            : (quote ?? price)?.shibVault
              ? "1% to SHIB Burn Vault. This is the entire swap fee, not an extra charge."
              : "Standard 1% House fee. This route does not fund a SHIB burn."}
        </p>
        <p className="text-xs text-white/65">
          {(quote ?? price)?.shibVault || [sellToken, buyToken].some(t => t.chainId === 1 && t.symbol === "SHIB")
            ? <a href="/shib#security" className="underline">SHIB fork tests · No independent audit report provided</a>
            : <a href="https://github.com/queenjoshi/Swap-Simulation/blob/main/SECURITY_AUDIT.md" className="underline">Earlier router development review · Not a third-party audit</a>}
        </p>
      </div>
    </details>
  );
}
