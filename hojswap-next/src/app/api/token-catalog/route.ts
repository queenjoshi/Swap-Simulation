import { NextResponse } from "next/server";
import { getAddress, isAddress } from "viem";
import { SUPPORTED_CHAIN_IDS } from "@/lib/chains";
import { registryTokens } from "@/lib/token-registry";

const LIFI_TOKENS_API = "https://li.quest/v1/tokens";
const MAX_TOKENS_PER_CHAIN = 2_500;
const SUPPORTED_CHAINS = new Set<number>(SUPPORTED_CHAIN_IDS);
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

async function referencePrices(chainId:number) {
  const chain = chainId===1 ? "ethereum" : "base";
  const weth = chainId===1 ? "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2" : "0x4200000000000000000000000000000000000006";
  const usdc = chainId===1 ? "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48" : "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
  const ids = [[ZERO_ADDRESS,"coingecko:ethereum","ETH"],[usdc,chain+":"+usdc,"USDC"],[weth,chain+":"+weth,"WETH"]];
  const response = await fetch("https://coins.llama.fi/prices/current/"+ids.map(row=>row[1]).join(","), {
    next:{revalidate:60}, signal:AbortSignal.timeout(3000),
  });
  if (!response.ok) return;
  const {coins} = await response.json();
  const prices = new Map<string,number>();
  for (const [address,id,symbol] of ids) {
    const coin = coins?.[id];
    if (coin?.symbol===symbol && Number.isFinite(coin.price) && coin.price>0 &&
        Math.abs(Date.now()/1000-coin.timestamp)<1800) prices.set(address,coin.price);
  }
  return prices;
}

type LiFiToken = {
  address?: string;
  chainId?: number;
  symbol?: string;
  name?: string;
  decimals?: number;
  logoURI?: string;
  priceUSD?: string;
  tags?: string[];
};

type LiFiTokensResponse = { tokens?: Record<string, LiFiToken[]> };

function cleanText(value: string | undefined, maxLength: number) {
  return value?.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, maxLength) ?? "";
}

function cleanLogoUrl(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || /dexscreener\.com$/i.test(url.hostname)) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function priceUsd(value: string | undefined) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

// Tokenized equities are financial securities, not crypto assets supported by
// HOJ Swap. Prefer provider classifications, with naming checks as a fallback
// for providers that omit tags on individual listings.
const TOKENIZED_EQUITY_TERMS = /\b(?:stock|stocks|equity|equities|share|shares|xstock|tokenized\s+(?:stock|equity|share))\b/i;
const EQUITY_ISSUER_TERMS = /\b(?:apple|tesla|nvidia|microsoft|amazon|alphabet|google|meta\s+platforms|netflix|coinbase|strategy|microstrategy|berkshire|spdr|vanguard|invesco|nasdaq|s&p\s*500|dow\s+jones)\b/i;

function isTokenizedEquity(token: LiFiToken) {
  const tags = token.tags?.map((tag) => tag.toLowerCase()) ?? [];
  if (tags.some((tag) => /^(?:stock|stocks|equity|equities|share|shares|xstock)$/.test(tag))) return true;
  const description = `${token.symbol ?? ""} ${token.name ?? ""}`;
  return TOKENIZED_EQUITY_TERMS.test(description) || EQUITY_ISSUER_TERMS.test(description);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const chainId = Number(requestUrl.searchParams.get("chainId"));
  const summaryOnly = requestUrl.searchParams.get("summary") === "1";
  if (!Number.isInteger(chainId) || !SUPPORTED_CHAINS.has(chainId)) {
    return NextResponse.json({ error: "Unsupported chain" }, { status: 400 });
  }

  try {
    const registered = await registryTokens(chainId);
    if (registered !== null) return NextResponse.json(
      { tokens: registered, count: registered.length, source: "registry", registryEnforced: true },
      { headers: { "Cache-Control": "no-store" } },
    );
    const headers: Record<string, string> = { Accept: "application/json" };
    const apiKey = process.env.LIFI_API_KEY?.trim();
    if (apiKey) headers["x-lifi-api-key"] = apiKey;

    const references = !summaryOnly && (chainId===1 || chainId===8453)
      ? referencePrices(chainId).catch(()=>undefined) : undefined;
    const response = await fetch(`${LIFI_TOKENS_API}?chains=${chainId}`, {
      cache: "no-store",
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`LI.FI tokens ${response.status}`);

    const payload = await response.json() as LiFiTokensResponse;
    const upstreamTokens = payload.tokens?.[String(chainId)] ?? [];
    const seen = new Set<string>();
    const prices = await references;
    const tokens = upstreamTokens
      .filter((token) => {
        const address = token.address?.toLowerCase();
        if (!address || !isAddress(address) || seen.has(address)) return false;
        if (token.chainId !== chainId || !token.symbol || !token.name) return false;
        if (isTokenizedEquity(token)) return false;
        if (!Number.isInteger(token.decimals) || token.decimals! < 0 || token.decimals! > 255) return false;
        seen.add(address);
        return true;
      })
      .slice(0, MAX_TOKENS_PER_CHAIN)
      .map((token) => ({
        symbol: cleanText(token.symbol, 24),
        name: cleanText(token.name, 80),
        address: token.address!.toLowerCase() === ZERO_ADDRESS ? undefined : getAddress(token.address!),
        decimals: token.decimals!,
        chainId,
        logo: cleanLogoUrl(token.logoURI),
        providerListed: true,
        priceUsd: prices?.get(token.address!.toLowerCase()) ?? priceUsd(token.priceUSD),
      }));

    if (summaryOnly) {
      return NextResponse.json(
        { count: tokens.length, source: "lifi" },
        { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=900" } },
      );
    }

    return NextResponse.json(
      { tokens, count: tokens.length, source: "lifi" },
      { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=900" } },
    );
  } catch (error) {
    console.error("[TOKEN CATALOG API]", error);
    return NextResponse.json(
      { tokens: [], count: 0, source: "unavailable", warning: "Token catalog checks are temporarily unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
