"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Flame, Menu, X } from "lucide-react";
import { useAccount } from "wagmi";
import { HOUSE_WALLET } from "@/lib/swap-fee";

const NAV_LINKS = [
  { label: "Swap & Bridge", href: "/" },
  { label: "How to Swap", href: "/how-to-swap" },
  { label: "Prices", href: "/prices" },
  { label: "SHIB Burn Vault", href: "/shib" },
  { label: "Transactions", href: "/transactions" },
  { label: "FAQ", href: "/faq" },
  { label: "About", href: "/about" },
  { label: "Community", href: "https://thehouseofjoshi.com", external: true },
  { label: "Contact", href: "/contact" },
];

const PAGE_TITLES: Record<string, string> = {
  "/": "Swap & Bridge",
  "/about": "About",
  "/faq": "FAQ",
  "/how-to-swap": "How to Swap",
  "/prices": "Prices",
  "/shib": "SHIB Vault",
  "/transactions": "Transactions",
};

function getPageTitle(location: string): string {
  for (const [path, title] of Object.entries(PAGE_TITLES)) {
    if (path === "/" && (location === "/" || location === "")) return title;
    if (path !== "/" && location.startsWith(path)) return title;
  }
  return "House of Joshi";
}

function isActive(linkHref: string, location: string) {
  if (linkHref === "/") return location === "/" || location === "";
  return location === linkHref || location.startsWith(linkHref + "/");
}

function shortAddress(address?: string) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function WalletButton() {
  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        mounted,
        openAccountModal,
        openChainModal,
        openConnectModal,
      }) => {
        const ready = mounted;
        const connected = ready && account && chain;

        if (!ready) {
          return <div className="h-10 w-20 rounded-full bg-white/5 sm:w-32" aria-hidden="true" />;
        }

        if (!connected) {
          return (
            <button
              type="button"
              onClick={openConnectModal}
              className="h-10 rounded-full bg-[rgba(212,175,55,0.95)] px-4 text-sm font-semibold leading-none text-black transition hover:bg-[rgba(212,175,55,0.85)]"
            >
              <span className="sm:hidden">Connect</span>
              <span className="hidden sm:inline">Connect Wallet</span>
            </button>
          );
        }

        if (chain.unsupported) {
          return (
            <button
              type="button"
              onClick={openChainModal}
              className="h-10 rounded-full bg-red-400/90 px-3 text-xs font-semibold text-black transition hover:bg-red-300 sm:px-4"
            >
              Wrong network
            </button>
          );
        }

        return (
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={openChainModal}
              className="hidden h-10 items-center rounded-full border border-white/10 bg-white/5 px-3 text-xs font-semibold text-white/75 transition hover:border-[rgba(212,175,55,0.3)] hover:text-white sm:inline-flex"
            >
              {chain.name}
            </button>
            <button
              type="button"
              onClick={openAccountModal}
              className="h-10 max-w-[7.25rem] truncate rounded-full bg-[rgba(212,175,55,0.95)] px-3 text-sm font-semibold leading-none text-black transition hover:bg-[rgba(212,175,55,0.85)] sm:max-w-[10rem]"
              title={account.address}
            >
              {account.displayName || shortAddress(account.address)}
            </button>
          </div>
        );
      }}
    </ConnectButton.Custom>
  );
}

export function Header() {
  const {address} = useAccount();
  const location = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/8 bg-[rgba(11,11,13,0.84)] backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <img
            src="/logo.png"
            alt="House of Joshi"
            className="h-8 w-8 object-contain transition group-hover:scale-105 sm:h-9 sm:w-9"
          />
          <div className="hidden sm:block">
            <span className="hoj-display block text-sm font-semibold leading-tight text-[rgba(212,175,55,0.95)]">
              House of Joshi
            </span>
            <span className="block text-[9px] text-white/35 leading-tight tracking-[0.18em] uppercase">
              Swap &amp; Bridge
            </span>
          </div>
          <span className="hoj-display hidden text-sm font-semibold text-[rgba(212,175,55,0.95)] min-[390px]:max-sm:inline">
            HOJ
          </span>
        </Link>

        <nav className="hidden items-center gap-0.5 xl:flex">
          {NAV_LINKS.map((link) =>
            link.external ? (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl px-3 py-2 text-[13px] text-white/60 transition hover:bg-white/5 hover:text-[rgba(212,175,55,0.9)]"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href, location) ? "page" : undefined}
                className={`rounded-xl px-2 py-2 text-[13px] transition ${
                  link.href === "/shib" ? "inline-flex items-center gap-1 whitespace-nowrap bg-orange-400/10 text-orange-300 hover:bg-orange-400/20 aria-[current=page]:ring-1 aria-[current=page]:ring-orange-300/50" :
                  isActive(link.href, location)
                    ? "bg-[rgba(212,175,55,0.12)] text-[rgba(212,175,55,0.95)]"
                    : "text-white/60 hover:bg-white/5 hover:text-[rgba(212,175,55,0.9)]"
                }`}
              >
                {link.href === "/shib" && <Flame aria-hidden size={15} />}
                {link.label}
              </Link>
            ),
          )}
        </nav>

        <div className="ml-auto flex items-center gap-3 xl:hidden">
          {!isActive("/shib", location) && <span className="hidden text-[13px] text-white/40 md:inline">{getPageTitle(location)}</span>}
          <Link href="/shib" aria-label="SHIB Burn Vault" onClick={() => setMenuOpen(false)}
            aria-current={isActive("/shib", location) ? "page" : undefined}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-orange-400/10 px-2 py-2 text-xs font-semibold text-orange-300 hover:bg-orange-400/20 aria-[current=page]:ring-1 aria-[current=page]:ring-orange-300/50">
            <Flame aria-hidden size={15} />
            <span className="sm:hidden">SHIB Vault</span>
            <span className="hidden sm:inline">SHIB Burn Vault</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <WalletButton />
          {address?.toLowerCase() === HOUSE_WALLET.toLowerCase() && (
            <Link href="/admin" onClick={() => setMenuOpen(false)} className="rounded-full border border-amber-300/30 px-3 py-2 text-xs text-amber-200">Admin</Link>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/60 hover:border-[rgba(212,175,55,0.3)] hover:text-white xl:hidden"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-white/8 bg-[rgba(11,11,13,0.98)] px-4 pb-4 pt-2 xl:hidden">
          {NAV_LINKS.map((link) =>
            link.external ? (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between rounded-xl px-3 py-3 text-sm text-white/65 hover:bg-white/5 hover:text-[rgba(212,175,55,0.9)]"
              >
                {link.label} <span className="text-white/30">↗</span>
              </a>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`block rounded-xl px-3 py-3 text-sm transition ${
                  isActive(link.href, location)
                    ? "text-[rgba(212,175,55,0.95)]"
                    : "text-white/65 hover:bg-white/5 hover:text-[rgba(212,175,55,0.9)]"
                }`}
              >
                {link.label}
              </Link>
            ),
          )}
        </div>
      )}
    </header>
  );
}
