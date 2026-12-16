const {chromium}=require('playwright'), http=require('http')
const original=Buffer.from('UmVnZWwgMQ0KQiZXDQpSZWdlbCAzIG5hIGhldCBhbXBlcnNhbmQNCg==','base64').toString()
const srv=http.createServer((req,res)=>{
 const path=req.url.split('?')[0],id=path.split('/')[3],buf=Buffer.from(id==='control'?original.replace('&',' en '):original)
 console.log('host',req.method,path,buf.length)
 if(path.endsWith('/contents'))return res.writeHead(200,{'Content-Type':'text/plain','Content-Length':buf.length}).end(buf)
 res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({BaseFileName:id+'.txt',OwnerId:'owner',Size:buf.length,UserId:'reader',UserFriendlyName:'reader',Version:id,UserCanWrite:false}))
})
;(async()=>{
 await new Promise(r=>srv.listen(8787,'0.0.0.0',r))
 const b=await chromium.launch(),base='http://127.0.0.1:8080'
 const xml=await (await fetch(base+'/hosting/discovery')).text()
 console.log(xml.match(/<action [^>]*ext="txt"[^>]*>/g)?.slice(0,4))
 const src=xml.match(/<action name="view" ext="txt" urlsrc="([^"]+)"/)[1].replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&').replace(/<[^>]*>/g,'')
 for(const id of ['control','report']){
 const p=await b.newPage()
 p.on('pageerror',e=>console.log('error',e.message.slice(0,100)))
 const url=src+'embed=1&WOPISrc='+encodeURIComponent('http://host.docker.internal:8787/wopi/files/'+id)
 console.log('opening',url)
 await p.setContent('<form method="post" action="'+url+'"><input name="access_token" value="test"><input name="access_token_ttl" value="0"></form>')
 await p.locator('form').evaluate(f=>f.submit())
 await p.waitForTimeout(14000)
 for(const f of p.frames()){
 console.log('frame',f.url().split('?')[0],(await f.locator('body').innerText()).slice(0,140))
 if(!f.url().includes('documenteditor/'))continue
 try{
 await f.locator('#box-tools button').click({timeout:5000})
 await f.locator('#idt-search').click({timeout:3000})
 const input=f.locator('#search-bar-text')
 for(const word of ['Regel','ampersand',id==='control'?'B en W':'B&W']){
 await input.fill(word,{timeout:2500});await input.press('Enter');await p.waitForTimeout(1300)
 console.log('RESULT',id,word,await f.locator('#search-bar-results').textContent({timeout:2000}))
 }
 }catch(e){console.log('ui',e.message.slice(0,200))}
 console.log('api',await f.evaluate(()=>{const a=window.editor||window.Asc?.editor; if(!a)return Object.keys(window).filter(k=>k.includes('ditor'));a.asc_selectAll?.();return [a.asc_GetSelectedText?.(),typeof a.asc_selectAll]}).catch(e=>e.message))
 }
 await p.close()
 }
 await b.close();srv.close()
})().catch(e=>{console.error(e);process.exit(1)})
