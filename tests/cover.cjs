// Render the game's existing title, level and public URL as a share card.
const { chromium } = require('@playwright/test')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
    await page.goto(pathToFileURL(resolve('index.html')).href)
    await page.screenshot({ path: 'menu.jpg', quality: 94 })
    await page.addStyleTag({ content: `
      header.bar, footer, #menu p, #menu .actions, #quickKeys, #cinders { display: none }
      #menu { top: 46% }
      #menu a { position:absolute; top:calc(100% + 42px); white-space:nowrap;
        font: bold 16px Consolas, monospace; color:#fff; text-decoration:none;
        border-left:4px solid var(--amber); background:#02080bd9; padding:12px 16px }
    ` })
    await page.evaluate(() => {
      const link = document.createElement('a')
      link.href = document.querySelector('link[rel=canonical]').href
      link.textContent = link.href
      document.querySelector('#menu').append(link)
    })
    await page.screenshot({ path: 'cover.jpg', quality: 94 })
  } finally {
    await browser.close()
  }
})()
