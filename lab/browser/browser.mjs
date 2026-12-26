import {fileURLToPath} from 'node:url'

export async function withPage(run) {
  // Playwright creates its browser profile and artifacts in the OS temp directory.
  const here=fileURLToPath(new URL('.',import.meta.url))
  process.env.TEMP=process.env.TMP=process.env.TMPDIR=here
  const {chromium}=await import('../../formuly/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try {
    const page=await browser.newPage({viewport:{width:1280,height:850},serviceWorkers:'block',acceptDownloads:false})
    page.setDefaultTimeout(5000)
    await page.context().route('**/*',route=>route.abort())
    await page.context().routeWebSocket('**/*',ws=>ws.close())
    return await run(page)
  } finally {await browser.close()}
}
