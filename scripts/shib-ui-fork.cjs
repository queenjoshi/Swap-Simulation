// Start scripts/shib-fork.cjs --ui on disposable Anvil :18549, then Next :3221 with both addresses, SHIB_ETHEREUM_RPC and ZEROX_API_KEY. Requires Chrome, ethers and playwright-core. Export SHIB_SWAP_ROUTER here too.
const {chromium}=require('playwright-core'),e=require('ethers')
const rpc='http://127.0.0.1:18549',p=new e.JsonRpcProvider(rpc)
;(async()=>{
const assert=require('node:assert/strict')
assert.match(await p.send('web3_clientVersion',[]),/anvil/i)
const router=e.getAddress(process.env.SHIB_SWAP_ROUTER)
const tokens={ETH:e.ZeroAddress,SHIB:'0x95ad61b0a150d79219dcf64e1e6cc01f0b64c4ce',WETH:'0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',USDC:'0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',BONE:'0x9813037ee2218799597d83d4a5b6f3b6778218d9'}
const a=await (await p.getSigner()).getAddress()
const browser=await chromium.launch({channel:'chrome',headless:true})
const sent=[]
const page=await browser.newPage()
try{
await page.route('**/*',async r=>{
 const url=new URL(r.request().url())
 if(url.origin==='http://127.0.0.1:3221')return r.continue()
 if(['ethereum-rpc.publicnode.com','rpc.ankr.com','cloudflare-eth.com'].includes(url.hostname)&&r.request().method()==='POST'){
 const body=await fetch(rpc,{method:'POST',headers:{'content-type':'application/json'},body:r.request().postData()})
 const data=await body.text()
 if(data.includes('"error"'))console.log(r.request().postData().slice(0,170),data.slice(0,350))
 return r.fulfill({body:data,contentType:'application/json',headers:{'access-control-allow-origin':'*'}})
 }
 return r.abort()
})
await page.exposeFunction('fork',async({method,params=[]})=>{
 console.log(method)
 if(method==='wallet_requestPermissions')return [{parentCapability:'eth_accounts'}]
 if(method==='eth_sendTransaction'){
  const tx=params[0]
  console.log('fork tx',tx.to,tx.data.slice(0,10))
  if(tx.to.toLowerCase()!==router.toLowerCase()){
   assert(Object.values(tokens).includes(tx.to.toLowerCase()))
   assert(tx.data.startsWith('0x095ea7b3'+'0'.repeat(24)+router.slice(2).toLowerCase()))
  }
 }
 if(!/^eth_(sendTransaction|blockNumber|estimateGas|call|get\w+|gasPrice|feeHistory|maxPriorityFeePerGas)$/.test(method))throw Error(method)
 const result=await p.send(method,params)
 if(method==='eth_sendTransaction')sent.push(result)
 return result
})
await page.addInitScript(a=>{window.ethereum={isMetaMask:true,chainId:'0x1',selectedAddress:a,on(){},removeListener(){},isConnected:()=>true,request:async q=>q.method==='eth_chainId'?'0x1':q.method==='eth_accounts'||q.method==='eth_requestAccounts'?[a]:q.method==='wallet_switchEthereumChain'?null:window.fork(q)}},a)
page.on('response',async r=>{if(/api\/(quote|price)$/.test(r.url())){const j=await r.json().catch(()=>({})); console.log(r.status(),j.error,j.shibVault)}})
await page.addInitScript(()=>window.addEventListener("eip6963:requestProvider",()=>window.dispatchEvent(new CustomEvent("eip6963:announceProvider",{detail:{info:{name:"ForkTest",uuid:"350670db-19fa-4704-a166-e52e178b59d2",rdns:"io.fork.test",icon:"data:image/png;base64,AA=="},provider:window.ethereum}}))))
page.on('request',r=>{if(/api\/(quote|price)$/.test(r.url()))console.log(r.method(),r.url())})
page.setDefaultTimeout(65000)
await page.goto('http://127.0.0.1:3221/shib',{waitUntil:'domcontentloaded',timeout:90000})
await page.getByRole('button',{name:/^Connect/}).first().click()
await page.getByText('ForkTest',{exact:true}).first().click({timeout:4000}).catch(()=>{})
await page.getByText('Connect your wallet to begin.').waitFor({state:'hidden',timeout:12000})
const input=page.getByPlaceholder('0',{exact:true}).first()
let current='ETH'
for(const symbol of (process.argv.length>2?process.argv.slice(2):['ETH','WETH','USDC','BONE'])){
 if(symbol!=='ETH'){
  if(current==='ETH' && process.argv[2]!=='ETH' && process.argv.length>2)await page.getByLabel('Flip tokens').click()
  await page.locator('button').filter({hasText:'▾'}).filter({hasText:current}).last().click()
  await page.getByPlaceholder('Search name, symbol, or address').fill(tokens[symbol])
  await page.getByRole('listbox').getByText(symbol,{exact:true}).last().click()
 }
 current=symbol
 for(const [sell,buy,amount] of symbol==='ETH'?[['ETH','SHIB','0.01'],['SHIB','ETH','10000']]:[['SHIB',symbol,'500000'],[symbol,'SHIB',{WETH:'0.0005',USDC:'1',BONE:'1'}[symbol]]]){
 if(sell===symbol && symbol!=='ETH'||buy==='ETH')await page.getByLabel('Flip tokens').click()
 console.log(sell,buy,amount)
 sent.length=0
 await input.fill(amount)
 await page.locator("button").filter({hasText:/^(Verify & swap|Approve & swap)/i}).first().click()
 await page.waitForFunction(()=>document.querySelector('input[placeholder="0"]').value===''||document.body.innerText.includes('Swap failed'),null,{timeout:45000})
 if(await input.inputValue())throw Error((await page.locator('body').innerText()).slice(-450))
 const receipt=await p.waitForTransaction(sent.at(-1),1,30000)
 assert.equal(receipt.status,1)
 assert.equal(e.getAddress(receipt.to),router)
 assert(receipt.logs.some(l=>l.address.toLowerCase()===router.toLowerCase()&&l.topics[0]===e.id('Swap(address,address,address,uint256,uint256,uint256,bytes32)')))
 const event=receipt.logs.find(l=>l.address.toLowerCase()===router.toLowerCase()&&l.topics[0]===e.id('Swap(address,address,address,uint256,uint256,uint256,bytes32)'))
 assert.deepEqual(event.topics.slice(1).map(x=>'0x'+x.slice(-40)),[a.toLowerCase(),tokens[sell],tokens[buy]])
 console.log('confirmed',amount,receipt.gasUsed)
 }
 if(symbol!=='ETH')await page.getByLabel('Flip tokens').click()
}
}catch(err){console.log(err.message.slice(0,250),(await page.locator('body').innerText()).slice(0,1500));process.exitCode=1}finally{await browser.close()}
})()
