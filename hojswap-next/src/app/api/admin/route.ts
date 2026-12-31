import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAddress, verifyMessage } from "viem";
import { createSiweMessage } from "viem/siwe";
import { HOUSE_WALLET } from "@/lib/swap-fee";
import { SWAP_SUPPORTED_CHAIN_IDS, getChainName } from "@/lib/chains";
import { TOKENS } from "@/lib/tokens";
import { getHojswapRouterAddress } from "@/lib/hojswap-router";
import { router } from "@/lib/shib-route";
import { GET as vaultSnapshot } from "../shib-vault/route";

const address = getAddress(HOUSE_WALLET);

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const secure = request.nextUrl.protocol === "https:";
  const cookie = secure ? "__Host-house-challenge" : "house-challenge";
  const reply = (data: unknown, status = 200, challenge = "") => {
    const response = NextResponse.json(data, {status, headers: {"Cache-Control":"private, no-store"}});
    response.cookies.set(cookie, challenge, {
      httpOnly:true, secure, sameSite:"strict", path:"/", maxAge:challenge ? 120 : 0,
    });
    return response;
  };
  if (!origin || origin !== request.nextUrl.protocol+"//"+request.headers.get("host") ||
      (!secure && !["localhost","127.0.0.1"].includes(request.nextUrl.hostname)) ||
      request.headers.get("content-type") !== "application/json") return reply({},403);
  const body = await request.json().catch(() => null);
  const message = (nonce:string, time:number) => createSiweMessage({
    address, chainId:1, domain:new URL(origin).host, uri:origin+"/admin", version:"1",
    nonce:createHash("sha256").update(nonce).digest("hex"),
    statement:"View one read-only HOJSWAP House dashboard snapshot. No transaction or token approval.",
    issuedAt:new Date(time), expirationTime:new Date(time+120000),
  });
  if (body?.action === "challenge") {
    const nonce = randomBytes(24).toString("hex");
    const time = Date.now();
    return reply({message:message(nonce,time)},200,nonce+"."+time);
  }
  const [nonce,stamp] = (request.cookies.get(cookie)?.value ?? "").split(".");
  const time = Number(stamp);
  if (body?.action !== "view" || !/^[a-f0-9]{48}$/.test(nonce) ||
      !Number.isSafeInteger(time) || time > Date.now() || Date.now()-time >= 120000 ||
      typeof body.signature !== "string" || !/^0x[0-9a-fA-F]{130}$/.test(body.signature) ||
      !await verifyMessage({address,message:message(nonce,time),signature:body.signature}).catch(()=>false))
    return reply({},401);

  const vault = await (await vaultSnapshot()).json();
  return reply({
    vault, router:vault.address ? router : null,
    quotesConfigured:Boolean(process.env.ZEROX_API_KEY?.trim()),
    networks:SWAP_SUPPORTED_CHAIN_IDS.map(id => ({
      id, name:getChainName(id), router:getHojswapRouterAddress(id),
      tokens:TOKENS.filter(token=>token.chainId===id).length,
    })),
  });
}
