"use client";
import { useMemo } from "react";
import {
  QuoteResponse,
  PriceResponse,
  calcPriceImpactPercent,
  formatFeeAmount,
  formatGasCostEth,
  NATIVE_ETH_ADDRESS,
} from "@/lib/quote";
import { formatUnits } from "viem";
import { Token, tokensForChain } from "@/lib/tokens";
import { formatNetworkFee, type GasFeeDisplay } from "@/lib/gas";

export function QuoteDetailsRows({
  feeAmount,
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
  const chainTokens = useMemo(
    () => tokensForChain(sellToken.chainId),
    [sellToken.chainId],
  );

  const decimalsByAddress = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of chainTokens) {
      if (t.address && t.decimals != null) m.set(t.address.toLowerCase(), t.decimals);
    }
    if (sellToken.address && sellDecimals != null)
      m.set(sellToken.address.toLowerCase(), sellDecimals);
    if (buyToken.address && buyDecimals != null)
      m.set(buyToken.address.toLowerCase(), buyDecimals);
    m.set(NATIVE_ETH_ADDRESS.toLowerCase(), 18);
    return m;
  }, [chainTokens, sellToken, buyToken, sellDecimals, buyDecimals]);

  const symbolByAddress = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of chainTokens) {
      if (t.address) m.set(t.address.toLowerCase(), t.symbol);
    }
    m.set(NATIVE_ETH_ADDRESS.toLowerCase(), nativeSymbol ?? "ETH");
    return m;
  }, [chainTokens, nativeSymbol]);

  const priceImpact = quote && price ? calcPriceImpactPercent(quote, price) : null;
  const gasEth = quote ? formatGasCostEth(quote.transaction) : null;

  const sym = nativeSymbol ?? "ETH";
  const gasDisplay: GasFeeDisplay | null = useMemo(() => {
    const totalFee = quote?.totalNetworkFee ?? price?.totalNetworkFee;
    return formatNetworkFee(
      totalFee,
      quote?.transaction?.gas,
      quote?.transaction?.gasPrice,
      nativeUsdPrice ?? null,
      sym,
    );
  }, [quote, price, nativeUsdPrice, sym]);

  const current = quote ?? price;
  const units = (raw?: string, decimals?: number | null) =>
    raw && /^\d+$/.test(raw) && decimals != null ? formatUnits(BigInt(raw), decimals) : null;
  const sell = units(current?.hojswapRouter?.sellAmount ?? current?.sellAmount, sellDecimals ?? sellToken.decimals);
  const buy = units(current?.buyAmount, buyDecimals ?? buyToken.decimals);
  const minimum = units(quote?.minBuyAmount, buyDecimals ?? buyToken.decimals);
  const rate = Number(buy) / Number(sell);

  const routeLabel = useMemo(() => {
    const fills = current?.route?.fills;
    if (!fills?.length) return null;
    return [...new Set(fills.map((f) => f.source))].join(" → ");
  }, [current?.route?.fills]);

  const houseFee = quote?.fees?.integratorFee ?? quote?.fees?.integratorFees?.[0] ?? null;
  const zeroExFee = quote?.fees?.zeroExFee ?? null;

  const houseFeeStr = formatFeeAmount(houseFee, decimalsByAddress, symbolByAddress);
  const zeroExFeeStr = formatFeeAmount(zeroExFee, decimalsByAddress, symbolByAddress);

  if (!current && !isQuoting) {
    return (
      <p className="text-[11px] text-white/45">
        Enter an amount to see rate, route, and fees.
      </p>
    );
  }

  if (isQuoting) {
    return <div className="text-[11px] text-white/50">Updating quote…</div>;
  }

  return (
    <div className="space-y-2 text-[11px] text-white/65">
      <Row label="Quote" value={quote?.transaction ? "Firm quote" : "Estimate only"} />
      {sell && <Row label="You send" value={sell+" "+sellToken.symbol} />}
      <Row label="Expected output" value={buy ? buy+" "+buyToken.symbol : "Unavailable"} />
      <Row label="Minimum received" value={minimum ? minimum+" "+buyToken.symbol : quote ? "Unavailable" : "Requires firm quote"} />
      <Row label="Rate" value={Number.isFinite(rate) && rate > 0 ? `1 ${sellToken.symbol} ≈ ${rate.toLocaleString("en-US",{maximumSignificantDigits:8})} ${buyToken.symbol}` : "Unavailable"} />
      {priceImpact != null ? (
        <Row
          label="Price impact"
          value={`${priceImpact >= 0 ? "" : "−"}${Math.abs(priceImpact).toFixed(2)}%`}
          highlight={Math.abs(priceImpact) >= 3 ? "warn" : undefined}
        />
      ) : null}
      <Row label="Route" value={routeLabel || (current?.shibVault ? "SHIB router via 0x" : "0x · sources unavailable")} />
      {gasDisplay ? (
        <Row
          label="Est. network fee"
          value={gasDisplay.usd
            ? `${gasDisplay.usd} (${gasDisplay.eth})`
            : gasDisplay.eth}
        />
      ) : gasEth ? (
        <Row label="Est. network fee" value={`~${gasEth} ${sym}`} />
      ) : <Row label="Est. network fee" value="Unavailable" />}
      <Row label={current?.shibVault ? "1% to SHIB Burn Vault" : "House fee (1%)"} value={feeAmount ?? houseFeeStr ?? "Unavailable"} />
      {zeroExFeeStr ? <Row label="0x fee" value={zeroExFeeStr} /> : null}
      {quote?.issues?.simulationIncomplete ? (
        <div className="text-amber-200/80">
          Simulation incomplete. Refresh the quote before signing.
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: "warn" }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-white/45">{label}</span>
      <span className={`min-w-0 text-right break-words ${highlight === "warn" ? "text-amber-200/90" : "text-white/85"}`}>
        {value}
      </span>
    </div>
  );
}
