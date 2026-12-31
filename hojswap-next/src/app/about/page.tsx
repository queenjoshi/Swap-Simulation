"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TokenLogo } from "@/components/TokenLogo";
import { tokenLogoCandidates } from "@/components/TokenSelect";
import { CHAIN_OPTIONS } from "@/lib/chains";
import { dedupeTokens, TOKENS, type Token as EvmToken } from "@/lib/tokens";
import { XRPL_ASSETS } from "@/lib/xrpl-native";
import { STELLAR_TOKENS } from "@/lib/stellar";
import { dedupeSolanaTokens, solanaTokenLogoCandidates, SOLANA_CORE_FALLBACK, type SolanaToken } from "@/lib/solana";

type Token = {
  id?: string;
  address?: `0x${string}`;
  chainId?: number;
  symbol: string;
  name: string;
  logo?: string | readonly string[];
};

const HOUSE_LOGO = "/logo.png";

const curatedTokenGroups: Array<{ title: string; eyebrow: string; tokens: Token[] }> = [
  {
    title: "Base Community",
    eyebrow: "Base",
    tokens: [
      { symbol: "QUEENJOSHI", name: "Queen Joshi", logo: HOUSE_LOGO },
      { symbol: "KINGJOSHI", name: "King Joshi", logo: HOUSE_LOGO },
      { symbol: "WETH", name: "Wrapped Ether", logo: "https://assets.coingecko.com/coins/images/2518/standard/weth.png" },
      { symbol: "cbBTC", name: "Coinbase Wrapped BTC", logo: "https://assets.coingecko.com/coins/images/40143/standard/cbbtc.webp" },
      { symbol: "AERO", name: "Aerodrome Finance", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0x940181a94A35A4569E4529A3CDfB74e38FD98631/logo.png" },
      { symbol: "BRETT", name: "Brett", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0x532f27101965dd16442E59d40670FaF5eBB142E4/logo.png" },
      {
        symbol: "SHIB",
        name: "SchismaticShib",
        logo: "https://s2.coinmarketcap.com/static/img/coins/200x200/37553.png",
      },
      { symbol: "MOG", name: "Mog Coin", logo: "/tokens/mog.png" },
      { symbol: "TOSHI", name: "Toshi", logo: "/tokens/toshi.png" },
      { symbol: "VIRTUAL", name: "Virtuals Protocol", logo: "https://assets.coingecko.com/coins/images/34057/standard/LOGOMARK.png" },
      { symbol: "MORPHO", name: "Morpho", logo: "https://assets.coingecko.com/coins/images/29837/standard/Morpho-token-icon.png" },
      { symbol: "DEGEN", name: "Degen", logo: "https://assets.coingecko.com/coins/images/34515/standard/android-chrome-512x512.png" },
      { symbol: "mr_lightspeed", name: "Mr. Lightspeed Creator Coin", logo: "/tokens/mr-lightspeed.jpg" },
      { symbol: "SPX", name: "SPX6900", logo: "https://coin-images.coingecko.com/coins/images/31401/large/centeredcoin_%281%29.png" },
      { symbol: "SYRUP", name: "Maple Finance", logo: "https://coin-images.coingecko.com/coins/images/51232/large/_syrup_token_logo.png" },
      { symbol: "FLUID", name: "Fluid", logo: "https://coin-images.coingecko.com/coins/images/14688/large/Frame_1686566116_%281%29_%281%29.png" },
      { symbol: "COW", name: "CoW Protocol", logo: "https://coin-images.coingecko.com/coins/images/24384/large/CoW-token_logo.png" },
      { symbol: "EUL", name: "Euler", logo: "https://coin-images.coingecko.com/coins/images/26149/large/Coingecko_logo_%281%29.png" },
      { symbol: "ZRO", name: "LayerZero", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0x6985884C4392D348587B19cb9eAAf157F13271cd/logo.png" },
      { symbol: "W", name: "Wormhole", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0xb0ffa8000886e57f86dd5264b9582b2ad87b2b91/logo.png" },
      { symbol: "AXL", name: "Axelar", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0x23ee2343b892b1bb63503a4fabc840e0e2c6810f/logo.png" },
      { symbol: "SUSHI", name: "Sushi", logo: "https://assets.coingecko.com/coins/images/12271/standard/512x512_Logo_no_chop.png" },
      { symbol: "NPC", name: "Non-Playable Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0xb166e8b140d35d9d8226e40c09f757bac5a4d87d/logo.png" },
      { symbol: "TIBBIR", name: "Ribbita by Virtuals", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/assets/0xa4a2e2ca3fbfe21aed83471d28b6f65a233c6e00/logo.png" },
      { symbol: "DOGINME", name: "doginme", logo: "https://coin-images.coingecko.com/coins/images/35123/large/doginme-logo1-transparent200.png" },
      { symbol: "SKI", name: "Ski Mask Dog", logo: "https://coin-images.coingecko.com/coins/images/37195/large/32992128-F52F-4346-84CA-8E0C48F43606.jpeg" },
      { symbol: "KEYCAT", name: "Keyboard Cat", logo: "https://coin-images.coingecko.com/coins/images/36608/large/IMG_9500.jpeg" },
      { symbol: "BENJI", name: "Basenji", logo: "https://coin-images.coingecko.com/coins/images/36416/large/photo_2025-12-04_22.13.35.png" },
    ],
  },
  {
    title: "Ethereum Tokens",
    eyebrow: "Ethereum",
    tokens: [
      { symbol: "SHIB", name: "Shiba Inu", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE/logo.png" },
      { symbol: "BONE", name: "Bone ShibaSwap", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x9813037ee2218799597d83D4a5B6F3b6778218d9/logo.png" },
      { symbol: "TREAT", name: "Treat146b", logo: "/tokens/treat146b.png" },
      { symbol: "OSCAR", name: "Oscar", logo: "/tokens/oscar.png" },
      { symbol: "BNB", name: "Binance Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xB8c77482e45F1F44dE1745F52C74426C631bDD52/logo.png" },
      { symbol: "MAME", name: "Mame Inu", logo: "/tokens/mame-inu.png" },
      { symbol: "WETH", name: "Wrapped Ether", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2/logo.png" },
      { symbol: "DAI", name: "Dai Stablecoin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x6B175474E89094C44Da98b954EedeAC495271d0F/logo.png" },
      { symbol: "LINK", name: "Chainlink", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x514910771AF9Ca656af840dff83E8264EcF986CA/logo.png" },
      { symbol: "UNI", name: "Uniswap", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984/logo.png" },
      { symbol: "AAVE", name: "Aave", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9/logo.png" },
      { symbol: "PEPE", name: "Pepe", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x6982508145454Ce325dDbE47a25d4ec3d2311933/logo.png" },
      { symbol: "FLOKI", name: "FLOKI", logo: "/tokens/floki.png" },
      { symbol: "ONDO", name: "Ondo", logo: "https://assets.coingecko.com/coins/images/26580/standard/ONDO.png" },
      { symbol: "ENA", name: "Ethena", logo: "https://assets.coingecko.com/coins/images/36530/standard/ethena.png" },
      { symbol: "USDe", name: "Ethena USDe", logo: "https://assets.coingecko.com/coins/images/33613/standard/usde.png" },
      { symbol: "PENDLE", name: "Pendle", logo: "https://assets.coingecko.com/coins/images/15069/standard/Pendle_Logo_Normal-03.png" },
      { symbol: "LDO", name: "Lido DAO", logo: "https://assets.coingecko.com/coins/images/13573/standard/Lido_DAO.png" },
      { symbol: "EIGEN", name: "EigenLayer", logo: "https://assets.coingecko.com/coins/images/37441/standard/eigenlayer.png" },
      { symbol: "PYUSD", name: "PayPal USD", logo: "https://assets.coingecko.com/coins/images/31212/standard/PYUSD_Logo_%282%29.png" },
    ],
  },
  {
    title: "Bridgeable Assets",
    eyebrow: "All chains",
    tokens: [
      { symbol: "USDC", name: "USD Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png" },
      { symbol: "USDT", name: "Tether USD", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png" },
      { symbol: "ETH", name: "Ether", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png" },
    ],
  },
  {
    title: "Polygon",
    eyebrow: "Polygon",
    tokens: [
      { symbol: "POL", name: "Polygon Ecosystem Token", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png" },
      { symbol: "USDC", name: "USD Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/assets/0x3c499c542cef5e3811e1192ce70d8cc03d5c3359/logo.png" },
      { symbol: "USDT", name: "Tether USD", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/assets/0xc2132D05D31c914a87C6611C10748AEb04B58e8F/logo.png" },
      { symbol: "WETH", name: "Wrapped Ether", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/assets/0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619/logo.png" },
      { symbol: "WBTC", name: "Wrapped BTC", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/assets/0x1BFD62B7D66453f26932296AB7c5409E839A7656/logo.png" },
      { symbol: "AAVE", name: "Aave", logo: "https://assets.coingecko.com/coins/images/12645/standard/AAVE.png" },
      { symbol: "LINK", name: "Chainlink", logo: "https://assets.coingecko.com/coins/images/877/standard/chainlink-new-logo.png" },
      { symbol: "DAI", name: "Dai Stablecoin", logo: "https://assets.coingecko.com/coins/images/9956/standard/Badge_Dai.png" },
    ],
  },
  {
    title: "BNB Chain",
    eyebrow: "BNB Chain",
    tokens: [
      { symbol: "BNB", name: "Binance Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/smartchain/info/logo.png" },
      { symbol: "USDT", name: "Tether USD", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/smartchain/assets/0x55d398326f99059fF775485246999027B3197955/logo.png" },
      { symbol: "USDC", name: "USD Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/smartchain/assets/0x8AC76a51cc950d9822D68b83FE1Ad97B32Cd580d/logo.png" },
      { symbol: "DOGE", name: "Binance-Peg Dogecoin", logo: "https://assets.coingecko.com/coins/images/5/standard/dogecoin.png" },
      { symbol: "FDUSD", name: "First Digital USD", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/smartchain/assets/0xc5f0f7b66764F6ec8C8Dff7BA683102295E16409/logo.png" },
      { symbol: "CAKE", name: "PancakeSwap Token", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/smartchain/assets/0x0E09FaBB73Bd3Ade0A17ECC321fD13a19E81cE82/logo.png" },
      { symbol: "BabyDoge", name: "Baby Doge Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/smartchain/assets/0xc748673057861a797275CD8A068AbB95A902e8de/logo.png" },
    ],
  },
  {
    title: "Arbitrum",
    eyebrow: "Arbitrum",
    tokens: [
      { symbol: "ARB", name: "Arbitrum", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/assets/0x912CE59144191C1204E64559FE8253a0e49E6548/logo.png" },
      { symbol: "ETH", name: "Ether", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png" },
      { symbol: "USDC", name: "USD Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/assets/0xaf88d065e77c8cC2239327C5EDb3A432268e5831/logo.png" },
      { symbol: "WETH", name: "Wrapped Ether", logo: "https://assets.coingecko.com/coins/images/2518/standard/weth.png" },
      { symbol: "USDT", name: "Tether USD", logo: "https://assets.coingecko.com/coins/images/325/standard/Tether.png" },
      { symbol: "WBTC", name: "Wrapped BTC", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599/logo.png" },
      { symbol: "GMX", name: "GMX", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/assets/0xfc5A1A6EB076a2C7aD06eD22C90d7E710E35ad0a/logo.png" },
      { symbol: "MAGIC", name: "MAGIC", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/assets/0x539bdE0d7Dbd336b79148AA742883198BBF60342/logo.png" },
      { symbol: "PENDLE", name: "Pendle", logo: "https://assets.coingecko.com/coins/images/15069/standard/Pendle_Logo_Normal-03.png" },
    ],
  },
  {
    title: "Optimism",
    eyebrow: "Optimism",
    tokens: [
      { symbol: "OP", name: "Optimism", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/assets/0x4200000000000000000000000000000000000042/logo.png" },
      { symbol: "ETH", name: "Ether", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png" },
      { symbol: "USDC", name: "USD Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/assets/0x0b2C639c533813f4Aa9D7837CAe62653423a6504/logo.png" },
      { symbol: "WETH", name: "Wrapped Ether", logo: "https://assets.coingecko.com/coins/images/2518/standard/weth.png" },
      { symbol: "USDT", name: "Tether USD", logo: "https://assets.coingecko.com/coins/images/325/standard/Tether.png" },
      { symbol: "SNX", name: "Synthetix Network", logo: "https://assets.coingecko.com/coins/images/3406/standard/SNX.png" },
      { symbol: "VELO", name: "Velodrome", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/assets/0x9560e827aF36c94D2Ac33a39bCE1Fe78631088Db/logo.png" },
      { symbol: "WLD", name: "World", logo: "https://assets.coingecko.com/coins/images/31069/standard/worldcoin.jpeg" },
      { symbol: "WCT", name: "WalletConnect Token", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/assets/0xef4461891dfb3ac8572ccf7c794664a8dd927945/logo.png" },
    ],
  },
  {
    title: "Avalanche",
    eyebrow: "Avalanche",
    tokens: [
      { symbol: "AVAX", name: "Avalanche", logo: "https://assets.coingecko.com/coins/images/12559/standard/Avalanche_Circle_RedWhite_Trans.png" },
      { symbol: "USDC", name: "USD Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png" },
      { symbol: "USDT", name: "Tether USD", logo: "https://assets.coingecko.com/coins/images/325/standard/Tether.png" },
      { symbol: "WETH", name: "Wrapped Ether", logo: "https://assets.coingecko.com/coins/images/2518/standard/weth.png" },
      { symbol: "WBTC", name: "Wrapped BTC", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599/logo.png" },
      { symbol: "JOE", name: "JoeToken", logo: "https://assets.coingecko.com/coins/images/17569/standard/traderjoe.png" },
    ],
  },
  {
    title: "Unichain",
    eyebrow: "Unichain",
    tokens: [
      { symbol: "ETH", name: "Ether", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png" },
      { symbol: "WETH", name: "Wrapped Ether", logo: "https://assets.coingecko.com/coins/images/2518/standard/weth.png" },
      { symbol: "USDC", name: "USD Coin", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png" },
    ],
  },
  {
    title: "Robinhood Chain",
    eyebrow: "Robinhood Chain",
    tokens: [
      { symbol: "ETH", name: "Ether", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png" },
      { symbol: "WETH", name: "Wrapped Ether", logo: "https://assets.coingecko.com/coins/images/2518/standard/weth.png" },
      { symbol: "USDG", name: "Global Dollar", logo: "https://assets.coingecko.com/coins/images/38917/standard/USDG.png" },
      { symbol: "CASHCAT", name: "Cash Cat", logo: "https://cdn.dexscreener.com/cms/images/g1-yMcP4iMdm1Yr2?width=800&height=800&quality=95&format=auto" },
      { symbol: "VEX", name: "ProjectVex", logo: "https://cdn.dexscreener.com/cms/images/dbR0nWyawKyvw7sI?width=800&height=800&quality=95&format=auto" },
      { symbol: "HOODRAT", name: "Hoodrat", logo: "https://cdn.dexscreener.com/cms/images/DhzR371m7aajusNq?width=800&height=800&quality=95&format=auto" },
      { symbol: "JUGGERNAUT", name: "The Juggernaut", logo: "https://cdn.dexscreener.com/cms/images/usHPD9u49cr88jb0?width=800&height=800&quality=95&format=auto" },
      { symbol: "MYSTERY", name: "Mystery", logo: "https://cdn.dexscreener.com/cms/images/JwljHMCJkD_V2vJ-?width=800&height=800&quality=95&format=auto" },
      { symbol: "ARROW", name: "Arrow", logo: "https://cdn.dexscreener.com/cms/images/qVNDzbSwL8Gxq58J?width=800&height=800&quality=95&format=auto" },
      { symbol: "VIBE CAT", name: "Vibing Cat", logo: "https://cdn.dexscreener.com/cms/images/SvZWvyPMDa5EREk9?width=800&height=800&quality=95&format=auto" },
      { symbol: "ROBIN", name: "ROBIN", logo: "https://cdn.dexscreener.com/cms/images/sWpWGY-Cmm_Q3sNp?width=800&height=800&quality=95&format=auto" },
      { symbol: "CashDog", name: "CashDog", logo: "https://cdn.dexscreener.com/cms/images/ZCcTasJqsozOQ5zI?width=800&height=800&quality=95&format=auto" },
      { symbol: "BOW", name: "bow.fun", logo: "https://cdn.dexscreener.com/cms/images/4Xon0TNmgTw8pn76?width=800&height=800&quality=95&format=auto" },
    ],
  },
  {
    title: "Chain-Native",
    eyebrow: "Cronos & XRP",
    tokens: [
      { symbol: "CRO", name: "Cronos", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/cronos/info/logo.png" },
      { symbol: "XRP", name: "XRP", logo: "/tokens/xrp.png" },
      { symbol: "RLUSD", name: "Ripple USD", logo: "https://coin-images.coingecko.com/coins/images/39651/large/RLUSD_200x200_%281%29.png" },
      { symbol: "KIND", name: "Kindred", logo: HOUSE_LOGO },
      { symbol: "NBAA", name: "NBAA", logo: HOUSE_LOGO },
      { symbol: "POL", name: "Polygon", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png" },
      { symbol: "BNB", name: "BNB Chain", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/smartchain/info/logo.png" },
      { symbol: "ARB", name: "Arbitrum", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/assets/0x912CE59144191C1204E64559FE8253a0e49E6548/logo.png" },
      { symbol: "OP", name: "Optimism", logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/assets/0x4200000000000000000000000000000000000042/logo.png" },
    ],
  },
];

const curatedLogos = new Map(
  curatedTokenGroups.flatMap((group) =>
    group.tokens
      .filter((token) => token.logo)
      .map((token) => [token.symbol.toUpperCase(), token.logo] as const),
  ),
);

function sortTokensAlphabetically(tokens: Token[]) {
  return [...tokens].sort((a, b) =>
    a.symbol.localeCompare(b.symbol, undefined, { sensitivity: "base" })
    || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

// Static catalogs are presentation fallbacks, not proof of registry admission.
const tokenGroups: Array<{ title: string; eyebrow: string; tokens: Token[] }> = [
  ...CHAIN_OPTIONS.map((chain) => ({
    title: `${chain.label} Tokens`,
    eyebrow: chain.label,
    tokens: dedupeTokens(TOKENS.filter((token) => token.chainId === chain.id))
      .map((token) => ({
        symbol: token.symbol,
        name: token.name,
        logo: tokenLogoCandidates({
          ...token,
          logo: token.logo ?? curatedLogos.get(token.symbol.toUpperCase()),
        }),
        address: token.address,
        chainId: token.chainId,
      })),
  })).filter((group) => group.tokens.length > 0),
  {
    title: "Solana Tokens",
    eyebrow: "Native Solana",
    tokens: SOLANA_CORE_FALLBACK.map((token) => ({
      symbol: token.symbol,
      name: token.name,
      logo: solanaTokenLogoCandidates(token),
      id: token.mint,
      address: undefined,
      chainId: undefined,
    })),
  },
  {
    title: "XRP Ledger Tokens",
    eyebrow: "Native XRP Ledger",
    tokens: XRPL_ASSETS.map((token) => ({
      symbol: token.symbol,
      name: token.name,
      logo: token.logo,
      address: undefined,
      chainId: undefined,
    })),
  },
  {
    title: "Stellar Tokens",
    eyebrow: "Native Stellar",
    tokens: STELLAR_TOKENS.map((token) => ({
      symbol: token.symbol, name: token.name, logo: token.logo, address: undefined, chainId: undefined,
    })),
  },
];

const networks = [
  { name: "Stellar", badge: "Native XLM", desc: "Native XLM and Circle USDC with Freighter wallet support and Stellar path-payment quotes. Swap signing requires the configured House Stellar fee wallet; XLM pays network fees and account reserves." },
  { name: "Arc", badge: "Registry gated", desc: "Arc uses USDC for network fees. Only active on-chain registry tokens are selectable; at least two admitted tokens and an available liquidity route are needed for swaps. Executable trades must pass House Guard simulation before signing." },
  { name: "XRP Ledger", badge: "Native Swap", desc: "XRP pairs for RLUSD, native USDC, SOLO, CasinoCoin, XRdoge, ARMY, DROP, FUZZY, PHNIX, SIGMA, SEAL, XRPH, and XPM through XRPL order-book and AMM liquidity using r-address wallets." },
  { name: "Solana", badge: "Live Discovery", desc: "Native SOL, stablecoins, NFT ecosystem assets, and verified community tokens discovered automatically, then routed through Jupiter Ultra." },
  { name: "Ethereum", badge: "Swap + Bridge", desc: "Deep liquidity including ONDO, ENA, USDe, PENDLE, LDO, EIGEN, PYUSD, blue chips, community tokens, and stablecoins." },
  { name: "Base", badge: "Swap + Bridge", desc: "Home for mr_lightspeed and its live Zora post-coin catalog, MORPHO, DEGEN, VIRTUAL, AERO, House of Joshi tokens, and core assets." },
  { name: "Zora", badge: "Token Catalog", desc: "Chain-aware discovery for creator and content coins deployed on Zora Network. Modern Zora coins deployed on Base remain listed under Base." },
  { name: "Polygon", badge: "Swap", desc: "POL, WETH, WBTC, USDC, USDT, AAVE, LINK, and DAI routed through 0x liquidity." },
  { name: "BNB Chain", badge: "Swap", desc: "BNB-native crypto assets routed through available 0x and PancakeSwap liquidity." },
  { name: "Arbitrum", badge: "Swap", desc: "ARB, PENDLE, ETH, stablecoins, GMX, MAGIC, and wrapped assets across Ethereum L2 liquidity." },
  { name: "Optimism", badge: "Swap", desc: "OP, WLD, ETH, stablecoins, SNX, and VELO across Ethereum L2 liquidity." },
  { name: "Avalanche", badge: "Swap", desc: "AVAX, JOE, stablecoins, WETH, and WBTC on Avalanche C-Chain." },
  { name: "Unichain", badge: "Swap", desc: "ETH, WETH, and USDC on Unichain for new Uniswap-native liquidity." },
  { name: "Robinhood Chain", badge: "Swap", desc: "ETH, WETH, USDG, CASHCAT, VEX, HOODRAT, JUGGERNAUT, MYSTERY, ARROW, VIBE CAT, ROBIN, CashDog, and BOW through 0x liquidity." },
  { name: "Linea", badge: "Swap", desc: "ETH and USDC swaps through 0x liquidity on Linea mainnet." },
  { name: "Scroll", badge: "Swap", desc: "ETH and USDC swaps through 0x liquidity on Scroll mainnet." },
  { name: "Mantle", badge: "Swap", desc: "MNT and USDC swaps through 0x liquidity on Mantle mainnet." },
  { name: "World Chain", badge: "Swap", desc: "ETH and bridged USDC swaps through 0x liquidity on World Chain." },
  { name: "Sonic", badge: "Swap", desc: "S and USDC swaps through 0x liquidity on Sonic mainnet." },
  { name: "Berachain", badge: "Swap", desc: "BERA and bridged USDC swaps through 0x liquidity on Berachain." },
  { name: "Ink", badge: "Swap", desc: "ETH and USDC swaps through 0x liquidity on Ink mainnet." },
  { name: "Monad", badge: "Swap", desc: "MON and USDC swaps through 0x liquidity on Monad mainnet." },
  { name: "HyperEVM", badge: "Swap", desc: "HYPE and USDC swaps through 0x liquidity on HyperEVM." },
  { name: "Plasma", badge: "Swap", desc: "XPL and USDT0 swaps through 0x liquidity on Plasma mainnet." },
  { name: "Cronos", badge: "Bridge", desc: "USDC, USDT, and ETH routes via Li.Fi between Ethereum, Base, and Cronos." },
];

export default function About() {
  const [lightspeedTokens, setLightspeedTokens] = useState<Token[]>([]);
  const [solanaTokens, setSolanaTokens] = useState<SolanaToken[]>(SOLANA_CORE_FALLBACK);
  const [automaticCatalogCount, setAutomaticCatalogCount] = useState<number | null>(null);
  const [arcTokens, setArcTokens] = useState<EvmToken[] | null>(null);
  const [arcCatalogError, setArcCatalogError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch("/api/token-catalog?chainId=5042", {
          cache: "no-store", signal: controller.signal,
        });
        const payload = await response.json() as { tokens?: EvmToken[]; registryEnforced?: boolean };
        if (!response.ok || !payload.registryEnforced || !Array.isArray(payload.tokens)) {
          throw new Error("Arc registry unavailable");
        }
        if (!controller.signal.aborted) {
          setArcTokens(payload.tokens);
          setArcCatalogError(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setArcTokens(null);
          setArcCatalogError(true);
        }
      }
    };
    void refresh();
    const timer = setInterval(refresh, 60_000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const loadLightspeedTokens = async () => {
      for (let attempt = 1; attempt <= 4; attempt += 1) {
        try {
          const response = await fetch("/api/zora-profile-tokens", {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) throw new Error(`Profile token API ${response.status}`);
          const tokens = await response.json() as Token[];
          if (!Array.isArray(tokens) || tokens.length === 0) {
            throw new Error("Profile token API returned no tokens");
          }
          setLightspeedTokens(tokens);
          return;
        } catch (error) {
          if (controller.signal.aborted) return;
          if (attempt === 4) {
            console.error("Error loading Lightspeed tokens on About:", error);
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, attempt * 1_000));
        }
      }
    };
    void loadLightspeedTokens();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.allSettled(CHAIN_OPTIONS.map(async (chain) => {
      const response = await fetch(`/api/token-catalog?chainId=${chain.id}&summary=1`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Token catalog ${chain.id}: ${response.status}`);
      const payload = await response.json() as { count?: number };
      return Number.isSafeInteger(payload.count) && payload.count! >= 0 ? payload.count! : 0;
    })).then((results) => {
      if (controller.signal.aborted) return;
      const counts = results
        .filter((result): result is PromiseFulfilledResult<number> => result.status === "fulfilled")
        .map((result) => result.value);
      if (counts.length > 0) setAutomaticCatalogCount(counts.reduce((total, count) => total + count, 0));
    }).catch((error) => {
      if (!controller.signal.aborted) console.error("Error loading automatic token catalog counts:", error);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/solana/tokens", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as { tokens?: SolanaToken[] };
        if (response.ok && payload.tokens?.length) setSolanaTokens(payload.tokens);
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error("Error loading Solana tokens on About:", error);
      });
    return () => controller.abort();
  }, []);

  const displayedTokenGroups = useMemo(() => tokenGroups.map((group) => {
    if (group.eyebrow === "Arc") {
      return {
        ...group,
        tokens: sortTokensAlphabetically((arcTokens ?? []).map((token) => ({
          ...token,
          logo: tokenLogoCandidates(token),
        }))),
      };
    }
    if (group.eyebrow === "Native Solana") {
      return {
        ...group,
        tokens: sortTokensAlphabetically(dedupeSolanaTokens(solanaTokens).map((token) => ({
          symbol: token.symbol,
          name: token.name,
          logo: solanaTokenLogoCandidates(token),
          id: token.mint,
          address: undefined,
          chainId: undefined,
        }))),
      };
    }
    if (group.eyebrow !== "Base" || lightspeedTokens.length === 0) {
      return { ...group, tokens: sortTokensAlphabetically(group.tokens) };
    }
    const tokensById = new Map<string, Token>(
      group.tokens.map((token) => [token.address?.toLowerCase() ?? token.symbol.toLowerCase(), token]),
    );
    for (const token of lightspeedTokens.filter((token) => token.chainId === 8453)) {
      const id = token.address?.toLowerCase() ?? token.symbol.toLowerCase();
      if (!tokensById.has(id)) tokensById.set(id, token);
    }
    return { ...group, tokens: sortTokensAlphabetically(Array.from(tokensById.values())) };
  }), [lightspeedTokens, solanaTokens, arcTokens]);

  const highlights = useMemo(() => [
    { value: String(CHAIN_OPTIONS.length + 3), label: "Networks shown" },
    {
      value: String(automaticCatalogCount ?? displayedTokenGroups.reduce((total, group) => total + group.tokens.length, 0)),
      label: automaticCatalogCount == null ? "Shown assets" : "Catalog assets",
    },
    { value: "1%", label: "House fee" },
  ], [automaticCatalogCount, displayedTokenGroups]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <section className="mb-10 grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[rgba(212,175,55,0.25)] bg-[rgba(212,175,55,0.07)] px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[rgba(212,175,55,0.82)]">
            Swap &amp; Bridge
          </div>
          <h1 className="hoj-display max-w-2xl text-3xl font-semibold leading-tight text-[rgba(212,175,55,0.96)] sm:text-4xl">
            House of Joshi across every chain that matters.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/66 sm:text-base">
            Trade and discover community tokens, blue-chip assets, stablecoins, and chain-native coins across {CHAIN_OPTIONS.length + 3} network catalogs from one non-custodial interface. A catalog listing does not guarantee an executable swap route.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-2xl bg-[rgba(212,175,55,0.95)] px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-[rgba(212,175,55,0.85)]"
            >
              Start Swapping
            </Link>
            <Link
              href="/prices"
              className="rounded-2xl border border-[rgba(212,175,55,0.35)] px-5 py-2.5 text-sm font-medium text-[rgba(212,175,55,0.9)] transition hover:bg-[rgba(212,175,55,0.08)]"
            >
              View Prices
            </Link>
          </div>
        </div>

        <div className="hoj-panel rounded-2xl p-5">
          <div className="mb-5 flex items-center gap-4">
            <img src="/logo.png" alt="House of Joshi" className="h-16 w-16 rounded-2xl object-contain" />
            <div>
              <div className="text-sm font-semibold text-white/90">HOJ Swap &amp; Bridge</div>
              <div className="text-xs text-white/50">Non-custodial trading with in-app route execution.</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {highlights.map((item) => (
              <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[0.035] p-3 text-center">
                <div className="text-xl font-semibold text-[rgba(212,175,55,0.92)]">{item.value}</div>
                <div className="mt-1 text-[10px] uppercase tracking-wider text-white/45">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mb-10 grid gap-3 sm:grid-cols-3">
        {[
          { title: "Automatic discovery", desc: "Trusted token registries continuously surface active Solana assets with original token artwork." },
          { title: "Listing checks", desc: "Catalogs use metadata and market-activity filters. A listing is not a security audit, and liquidity can change." },
          { title: "Wallet-first", desc: "You sign every transaction directly from your own wallet." },
        ].map((item) => (
          <div key={item.title} className="hoj-panel rounded-2xl p-4">
            <h2 className="text-sm font-semibold text-white/90">{item.title}</h2>
            <p className="mt-2 text-xs leading-6 text-white/55">{item.desc}</p>
          </div>
        ))}
      </section>

      <section className="mb-10">
        <SectionHeading
          eyebrow="Supported chains"
          title="Every network available in HOJ Swap"
          desc="Choose a chain in the swap interface to discover its current token catalog, pricing, and available routes."
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {networks.map((network) => (
            <details key={network.name} className="group hoj-panel overflow-hidden rounded-2xl">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-4 marker:content-none">
                <h3 className="text-sm font-semibold text-white/90">{network.name}</h3>
                <span className="ml-auto shrink-0 rounded-full border border-[rgba(212,175,55,0.3)] px-2 py-0.5 text-[9px] uppercase tracking-wider text-[rgba(212,175,55,0.75)]">{network.badge}</span>
                <span className="text-xs text-[rgba(212,175,55,0.8)] transition group-open:rotate-180" aria-hidden="true">▾</span>
              </summary>
              <p className="border-t border-white/8 px-4 py-4 text-xs leading-6 text-white/54">{network.desc}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="hoj-panel mb-10 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <TokenLogo symbol="Arc" logo="https://cdn.prod.website-files.com/685311a976e7c248b5dfde95/68926aad995d4eae931403a4_arc-favicon-256x256.png" />
          <h2 className="hoj-display text-xl text-white/90">Arc, with USDC for gas</h2>
        </div>
        <p className="mt-4 text-sm leading-7 text-white/60">
          Select Arc to view active registry tokens. Keep USDC available for both your trade and network fees,
          review the minimum received, and allow House Guard to simulate the transaction before you sign.
          A quote shows current route availability; it does not guarantee execution.
        </p>
        <p role="status" className="mt-3 text-sm leading-7 text-[rgba(212,175,55,0.9)]">
          {arcCatalogError
            ? "The Arc registry cannot be checked right now. Token availability is unknown and swaps remain blocked until checks succeed."
            : arcTokens === null
              ? "Checking the active Arc token registry…"
              : arcTokens.length < 2
                ? `Active registry tokens: ${arcTokens.map(token => token.symbol).join(", ") || "none"}. Swaps require a second reviewed token to be admitted by the registry owner.`
                : `${arcTokens.length} active registry tokens. Quotes still depend on liquidity; a listing is not a guarantee of execution or safety.`}
        </p>
        <p className="mt-3 text-xs leading-6 text-white/50">
          Arc token selection and quotes use the active on-chain registry. Automated listing requires a
          separately configured screening worker; neither a registry listing nor a screening result is a security guarantee.
        </p>
        <a className="mt-4 inline-block text-sm text-[rgba(212,175,55,0.9)] underline" href="https://explorer.arc.io/address/0x2C5F372746330465C3f4084CE6C6aBce22a48B4d" target="_blank" rel="noopener noreferrer">View the Arc swap router</a>
        <a className="ml-4 mt-4 inline-block text-sm text-[rgba(212,175,55,0.9)] underline" href="https://explorer.arc.io/address/0x6aCaf964bCf4551CC55Afaf12d6e6a8ef7138875" target="_blank" rel="noopener noreferrer">View the Arc token registry</a>
      </section>

      <section className="mb-10 grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="hoj-panel rounded-2xl p-5">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-[rgba(212,175,55,0.65)]">How it works</div>
          <h2 className="mt-2 text-lg font-semibold text-white/90">Three actions, one route.</h2>
          <p className="mt-3 text-sm leading-7 text-white/58">
            Connect a wallet, choose tokens and chains, then confirm the quote. The app handles routing, fee display, and transaction history.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { step: "1", title: "Connect", desc: "Use an EVM wallet, Phantom, Solflare, Backpack, Xaman, or another wallet offered for the selected network." },
            { step: "2", title: "Route", desc: "Pick a swap or bridge path and review slippage, fees, and outputs." },
            { step: "3", title: "Confirm", desc: "Sign from your wallet and track the transaction in-app." },
          ].map((item) => (
            <div key={item.step} className="hoj-panel rounded-2xl p-4">
              <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-[rgba(212,175,55,0.15)] text-sm font-bold text-[rgba(212,175,55,0.9)]">
                {item.step}
              </div>
              <h3 className="text-sm font-semibold text-white/90">{item.title}</h3>
              <p className="mt-2 text-xs leading-6 text-white/52">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[rgba(212,175,55,0.22)] bg-[rgba(212,175,55,0.055)] p-6">
        <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 className="hoj-display text-lg font-semibold text-[rgba(212,175,55,0.92)]">Ready to trade?</h2>
            <p className="mt-2 text-sm leading-6 text-white/58">
              Standard House fees support the treasury and development. On eligible Ethereum swaps labeled “1% to SHIB Burn Vault,” the full 1% fee goes to the burn vault instead. <a className="text-orange-200 underline" href="/shib#burn-guide">See how burns work</a>.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-2xl bg-[rgba(212,175,55,0.95)] px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-[rgba(212,175,55,0.85)]"
            >
              Open Swap
            </Link>
            <Link
              href="/contact"
              className="rounded-2xl border border-[rgba(212,175,55,0.35)] px-5 py-2.5 text-sm font-medium text-[rgba(212,175,55,0.9)] transition hover:bg-[rgba(212,175,55,0.08)]"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionHeading({ eyebrow, title, desc }: { eyebrow: string; title: string; desc?: string }) {
  return (
    <div className="mb-5 max-w-2xl">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-[rgba(212,175,55,0.65)]">{eyebrow}</div>
      <h2 className="hoj-display mt-2 text-xl font-semibold text-[rgba(212,175,55,0.92)]">{title}</h2>
      {desc && <p className="mt-2 text-sm leading-6 text-white/56">{desc}</p>}
    </div>
  );
}

function TokenTile({ symbol, name, logo }: Token) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-white/8 bg-white/[0.025] p-2.5">
      <TokenLogo symbol={symbol} logo={logo} size="sm" />
      <div className="min-w-0 text-left">
        <div className="truncate text-xs font-semibold text-white/90" title={symbol}>{symbol}</div>
        <div className="mt-0.5 truncate text-[10px] text-white/42" title={name}>{name}</div>
      </div>
    </div>
  );
}
