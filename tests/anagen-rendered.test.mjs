import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';

async function nextServer(mode) {
 const reservation=createServer();reservation.listen(0,'127.0.0.1');await once(reservation,'listening');
 const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
 const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{
  stdio:['ignore','pipe','pipe'],env:{...process.env,DATABASE_URL:'',RENOVA_MAINTENANCE_MODE:mode,NEXT_TELEMETRY_DISABLED:'1',NODE_ENV:'production'}
 });
 let ready=false,output='';
 await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(new Error('Local production server did not start.')),20000);
  child.on('exit',()=>{clearTimeout(timeout);if(!ready)reject(new Error('Local production server stopped before readiness.'));});
  const data=bytes=>{output+=bytes.toString();if(!ready&&/Ready in/.test(output)){ready=true;clearTimeout(timeout);resolve();}};
  child.stdout.on('data',data);child.stderr.on('data',data);
 }).catch(error=>{child.kill('SIGTERM');throw error;});
 return {fetch:path=>fetch(`http://127.0.0.1:${port}${path}`,{redirect:'manual',signal:AbortSignal.timeout(10000)}),close:async()=>{child.kill('SIGTERM');if(child.exitCode===null)await once(child,'exit');}};
}

test('native production Gold and Electric Lime pages keep their URLs, shared order form and local media',async()=>{
 const server=await nextServer('off');
 try {
  for(const [path,theme] of [['/anagen','gold'],['/anagen2','lime']]){
  const response=await server.fetch(path);assert.equal(response.status,200,path);
  const html=await response.text();
  assert.match(html,/Anagen Hair Reviver/);
  assert.ok(html.includes(`data-anagen-theme="${theme}"`),`${path}: intended colour variant`);
  const main=html.match(/<main(?=[^>]*data-anagen-theme=)[^>]*>/)?.[0]||'';
  if(theme==='lime')assert.match(main,/limeTheme/);else assert.doesNotMatch(main,/limeTheme/);
  assert.ok(html.includes(`href="${path}"`),`${path}: product wordmark stays on this page`);
  assert.match(html,/<img(?=[^>]*src="\/anagen\/product-studio\.webp")(?=[^>]*loading="eager")(?=[^>]*fetchPriority="high")[^>]*>/i);
  const productBytes=(await stat(resolve('public/anagen/product-studio.webp'))).size;
  assert.ok(productBytes>0 && productBytes<200000,'Hero product image is optimized for mobile');
  const productPhoto=await server.fetch('/anagen/product-studio.webp');
  assert.equal(productPhoto.status,200);assert.match(productPhoto.headers.get('content-type'),/image\/webp/);
  const canonical=html.match(/<link(?=[^>]*rel="canonical")[^>]*href="([^"]+)"[^>]*>/)?.[1];
  assert.equal(canonical,`https://shoprenova.com.ng${path}`);
  const productData=[...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(match=>JSON.parse(match[1])).find(value=>value['@type']==='Product');
  assert.ok(productData,`${path}: product structured data is present`);
  assert.equal(productData.offers.url,`https://shoprenova.com.ng${path}`);
  assert.equal(productData.sku,'REN-ANAGEN-10G');
  for(const text of ['id="order-form"','name="whatsappPhone"','₦10,500','₦19,500','₦26,000','TODAY /','24-HOUR DELIVERY','subject to address &amp; dispatch confirmation'])assert.ok(html.includes(text),text);
  if(theme==='lime')assert.ok(html.includes('1–2 working days'),'Electric Lime delivery note');
  assert.doesNotMatch(html,/name="(?:alternativePhone|cityTown|email|availabilityDay|commitment)"/);
  assert.match(html,/<select(?=[^>]*id="anagen-lga")(?![^>]*required)[^>]*>/);
  assert.ok(html.includes('id="anagen-comparisons"'));
  assert.ok(html.includes('Previous photo') && html.includes('Next photo'));
  assert.equal((html.match(/alt="Before-and-after hair comparison supplied by Renova, photo /g)||[]).length,9);
  assert.doesNotMatch(html,/AI-generated|Illustrative example only|\/anagen\/illustrations\//);
  for(let number=1;number<=9;number++){
   const file=`photo-${String(number).padStart(2,'0')}.webp`;
   const bytes=(await stat(resolve('public/anagen/customer-gallery',file))).size;
   assert.ok(bytes>0 && bytes<250000,`${file}: optimized local image`);
   assert.ok(html.includes(`/anagen/customer-gallery/${file}`));
  }
  const picture=await server.fetch('/anagen/customer-gallery/photo-01.webp');
  assert.equal(picture.status,200);assert.match(picture.headers.get('content-type'),/image\/webp/);
  assert.doesNotMatch(html,/1023272507453983|2347032161983|process_order\.php|shortclicktechnologies|Reply STOP|<video|\/anagen\/[12]\.mp4/);
  for(const file of ['product-studio.webp','anagenraw.jpg','ari.jpg','hair1.jpg','hair2.jpg','hair3.jpg']){
   assert.ok((await stat(resolve('public/anagen',file))).size>0);assert.ok(html.includes('/anagen/'+file));
  }
  const cssPaths=[...html.matchAll(/<link(?=[^>]*rel="stylesheet")[^>]*href="([^"]+)"[^>]*>/g)].map(match=>match[1]);
  assert.ok(cssPaths.length>0,`${path}: production stylesheets are linked`);
  let css='';
  for(const cssPath of cssPaths){const response=await server.fetch(cssPath);assert.equal(response.status,200);css+=await response.text();}
  assert.match(css,/--radiant-gold:\s*(?:#ffd700|gold)/i);
  assert.match(css,/--accent:\s*#7fff00/i);
  }
  for(const path of ['/products/anagen','/offers/anagen']){
   const redirect=await server.fetch(path);assert.ok([307,308].includes(redirect.status),`${path}: ${redirect.status}`);
   assert.equal(new URL(redirect.headers.get('location'),'http://localhost').pathname,'/anagen');
  }
  assert.equal((await server.fetch('/api/health')).status,200);
  assert.equal((await server.fetch('/api/migration/status')).status,404);
 }finally{await server.close();}
 const stylesheet=await readFile('app/anagen/anagen.module.css','utf8');
 assert.match(stylesheet,/@media \(max-width: 700px\)/);assert.match(stylesheet,/prefers-reduced-motion/);
});

test('native production Anagen 3 serves an independent page with the shared checkout and local campaign media', async () => {
 const server = await nextServer('off');
 try {
  const campaign = '?fbclid=test-click&utm_source=facebook&utm_campaign=november&utm_content=hair%20care';
  const alias = await server.fetch('/anagen/3' + campaign);
  assert.equal(alias.status, 308);
  const destination = new URL(alias.headers.get('location'), 'http://localhost');
  assert.equal(destination.pathname, '/anagen3');
  assert.deepEqual([...destination.searchParams], [...new URLSearchParams(campaign)]);
  assert.equal((await server.fetch(destination.pathname + destination.search)).status, 200);
  assert.equal((await server.fetch('/api/anagen/availability')).headers.get('cache-control'), 'no-store');
  const response = await server.fetch('/anagen3');
  assert.equal(response.status, 200);
  const html = await response.text();
  for (const text of [
   'https://shoprenova.com.ng/anagen3', 'id="anagen3-primary"', 'id="order-form"',
   'Anagen Hair Reviver', 'Large sealed sachet', 'Pay on delivery',
   'Before &amp; after photos', 'Photos shared by Anagen’s supplier', 'What comes with your order',
   '₦10,500', '₦19,500', '₦26,000', 'Save ₦6,000', 'Save ₦1,500', 'Save ₦5,500',
   'name="fullName"', 'name="phone"', 'name="whatsappPhone"', 'name="streetAddress"',
   'name="stateCode"', 'data-anagen-funnel="anagen3"',
   'Leave blank to use your delivery number for WhatsApp updates.', 'data-anagen-whatsapp-support', 'Place my order — pay on delivery',
  ]) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /name="commitment"|I confirm that I intend to receive this order/);
  const hero = html.match(/<section[^>]*aria-labelledby="anagen3-heading"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? "";
  const heroSources = [...hero.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)].map(([, src]) => src);
  const heroComparison = "/anagen3/hero-comparison.webp";
  const manifest = JSON.parse(await readFile('app/anagen3/previews.json', 'utf8'));
  const pathsFor = original => manifest[original].map(variant => variant.src);
  assert.ok(pathsFor('/anagen3/pack-860.webp').includes(heroSources[0]));
  assert.ok(pathsFor(heroComparison).includes(heroSources[1]));
  assert.equal(heroSources[1], heroSources[2]);
  assert.equal(heroSources.length, 3);
  assert.match(hero, /<img(?=[^>]*\bloading="eager")(?=[^>]*\bfetchpriority="high")(?=[^>]*\bsrcset=)/i);
  assert.ok(hero.includes(`href="${heroComparison}"`), "The hero comparison links to the original");
  assert.match(hero, /<span>Before<\/span>[\s\S]*<span>After<\/span>/);
  assert.match(hero, /id="packages"[\s\S]*id="anagen3-primary"/);
  assert.deepEqual([...hero.matchAll(/<input(?=[^>]*name="anagen-package")[^>]*value="(\d+)"/g)].map(([, packs]) => packs), ['1', '2', '3']);
  for (const text of ['₦10,500', '₦19,500', '₦26,000', 'Free delivery', 'Pay on delivery']) assert.ok(hero.includes(text), text);
  assert.doesNotMatch(html, /application illustration|\/anagen3\/(?:previews\/)?(?:application-\d+|concern-)/i);
  const gallery = html.match(/<section id="customer-photos"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? "";
  const photoSources = [...gallery.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)].map(([, src]) => src);
  const galleryPaths = [7, 4, 2, 3, 5, 6, 8, 9].map(number => `/anagen/customer-gallery/photo-${String(number).padStart(2, "0")}.webp`);
  assert.equal(photoSources.length, 11);
  galleryPaths.forEach((original, index) => assert.ok(pathsFor(original).includes(photoSources[index])));
  const originalPaths = [...galleryPaths, "/anagen/hair1.jpg", "/anagen/hair2.jpg", "/anagen/hair3.jpg"];
  const [featured, expanded] = gallery.split("<details");
  assert.equal((featured.match(/<img\b/g) || []).length, 2);
  assert.equal((expanded.match(/<img\b/g) || []).length, 9);
  assert.equal((gallery.match(/loading="lazy"/g) || []).length, 11);
  assert.ok(!gallery.includes(heroComparison), "The opening comparison is not repeated");
  assert.deepEqual([...gallery.matchAll(/<a href="(\/anagen\/[^"]+)"/g)].map(([, href]) => href), originalPaths);
  for (const original of [heroComparison, ...originalPaths]) assert.equal((await server.fetch(original)).status, 200, original);
  const testimonials = html.match(/<section id="customer-testimonials"[^>]*>[\s\S]*?<\/section>/);
  assert.ok(testimonials, "Customer testimonials are rendered on Anagen 3");
  assert.match(html.slice(testimonials.index + testimonials[0].length), /^\s*<section id="order-form"/);
  const testimonialPaths = [1, 2, 3, 4, 5].map(number => `/anagen3/testimonials/whatsapp-${number}.png`);
  assert.deepEqual([...testimonials[0].matchAll(/<a href="(\/anagen3\/testimonials\/[^"]+)"/g)].map(([, src]) => src), testimonialPaths);
  assert.equal((testimonials[0].match(/<img\b/g) || []).length, 5);
  assert.equal((testimonials[0].match(/loading="lazy"/g) || []).length, 5);
  assert.doesNotMatch(testimonials[0], /<blockquote\b/);
  for (const path of testimonialPaths) {
   const original = await server.fetch(path);
   assert.equal(original.status, 200, path);
   assert.match(original.headers.get('content-type'), /image\/png/);
  }
  assert.ok(hero.includes('href="#customer-testimonials"'), "The first screen links to the testimonials");
  assert.ok((html.match(/href="#order-form"/g) || []).length >= 2, "Customers can order from the header and package selector");
  assert.doesNotMatch(html, /choicemartng\.com|shopibesta\.com/);
  assert.match(html, /<select(?=[^>]*id="anagen-lga")(?![^>]*required)[^>]*>/);
  for (const asset of ['pack-540.webp', 'pack-860.webp', 'concern-edges.webp', 'concern-breakage.webp', 'concern-scalp.webp', 'blend.webp', 'sachets.webp', 'pouch.webp']) {
   const image = await server.fetch(`/anagen3/${asset}`);
   assert.equal(image.status, 200);
   assert.match(image.headers.get('content-type'), /image\/webp/);
   assert.ok((await image.arrayBuffer()).byteLength < 80000, `${asset} is optimized`);
  }
  const preview = await server.fetch(pathsFor(heroComparison)[0]);
  assert.equal(preview.status, 200);
  assert.match(preview.headers.get('content-type'), /image\/webp/);
  assert.match(preview.headers.get('cache-control'), /max-age=31536000.*immutable/);
  assert.ok((await preview.arrayBuffer()).byteLength < 30000, "The smallest proof image fits a phone");
  const stylesheets = [...html.matchAll(/<link(?=[^>]*rel="stylesheet")[^>]*href="([^"]+)"[^>]*>/g)];
  let css = '';
  for (const [, path] of stylesheets) css += await (await server.fetch(path)).text();
  assert.ok(css.includes('--blue:') && css.includes('--action:'));
  assert.doesNotMatch(css, /\.site-header\b|\.admin-shell\b/);
  for (const [path, selector] of [['/about', '.site-header'], ['/checkout', '.checkout-shell'], ['/admin/login', '.admin-access']]) {
   const response = await server.fetch(path);
   assert.equal(response.status, 200, path);
   const html = await response.text();
   const links = [...html.matchAll(/<link(?=[^>]*rel="stylesheet")[^>]*href="([^"]+)"[^>]*>/g)];
   const css = await Promise.all(links.map(async ([, url]) => (await server.fetch(url)).text()));
   assert.ok(css.some(sheet => sheet.includes(selector)), `${path}: ${selector} stays styled`);
  }
 } finally { await server.close(); }
});

test('native production maintenance serves a retryable page while health and owner sign-in stay available',async()=>{
 const server=await nextServer('on');
 try {
  for(const path of ['/','/anagen','/anagen2','/anagen3','/checkout','/api/anagen/order','/api/checkout/place-order','/api/orders/reminders/run','/api/whatsapp/webhook']){
   const response=await server.fetch(path);assert.equal(response.status,503,path);assert.equal(response.headers.get('retry-after'),'60');
  }
  assert.equal((await server.fetch('/api/health')).status,200);
  const login=await server.fetch('/admin/login');assert.equal(login.status,200);assert.match(await login.text(),/Owner sign in|Owner sign-in|Sign in/i);
 }finally{await server.close();}
});

