// NODE_PATH=<含 playwright 的 node_modules 路径> node tests/browser/documentLinks.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const esbuild = require('esbuild')
const ts = require('typescript')
const root = path.join(__dirname, '../..')
function compile(file) {
  return ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText
}
const loaded = { exports: {} }
new Function('module', 'exports', 'require', compile('src/main/documentLink.ts'))(loaded, loaded.exports, require)
const source = process.argv[2]
const content = source ? fs.readFileSync(source, 'utf8') : '[报告](资料/报告%20A.md#测试章节)\n\n[不存在](missing.md)'
const bundle = esbuild.buildSync({ entryPoints: [path.join(root, 'src/renderer/markdown.ts')], bundle: true, write: false, format: 'iife', globalName: 'MarkdownRender', platform: 'browser' }).outputFiles[0].text
async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage()
    const opened = []
    const menus = []
    await page.exposeFunction('showLinkMenu', (href, text) => { menus.push({ href, text }) })
    await page.exposeFunction('openLocalDocument', async (href) => {
      const target = loaded.exports.resolveDocumentLink(source || '/tmp/评审包/说明.md', href)
      if (source) assert(fs.statSync(target.path).isFile(), '真实引用文件应存在')
      if (href === 'missing.md') throw new Error('引用文档不存在')
      opened.push(target)
    })
    await page.setContent('<article></article><div id="error"></div>')
    await page.addScriptTag({ content: bundle })
    await page.evaluate(({ content, directory }) => {
      document.querySelector('article').innerHTML = MarkdownRender.renderMarkdown(content, directory)
    }, { content, directory: source ? path.dirname(source) : '/tmp/评审包' })
    const schemes = await page.evaluate(() => {
      const div = document.createElement('div')
      div.innerHTML = MarkdownRender.renderMarkdown('[本地](file:///tmp/报告.md) [网页](https://example.com) [危险](javascript:alert(1))', '/tmp')
      return { local: div.querySelector('a[href^="file:"]')?.getAttribute('href'), web: div.querySelector('a[href^="https:"]')?.target,
        dangerous: div.querySelector('a[href^="javascript:"]') !== null }
    })
    assert.equal(schemes.local, 'file:///tmp/%E6%8A%A5%E5%91%8A.md')
    assert.equal(schemes.web, '_blank')
    assert.equal(schemes.dangerous, false)
    await page.evaluate((compiled) => {
      const loaded = { exports: {} }
      new Function('module', 'exports', compiled)(loaded, loaded.exports)
      window.links = loaded.exports
      window.cleanup = links.bindDocumentLinks(document.querySelector('article'), window.openLocalDocument,
        (anchor) => { window.lastAnchor = anchor },
        (message) => { document.querySelector('#error').textContent = message })
    }, compile('src/renderer/documentLinks.ts'))
    await page.evaluate(() => {
      window.cleanupMenu = links.bindDocumentLinkMenu(document.querySelector('article'), window.showLinkMenu,
        (message) => { document.querySelector('#error').textContent = message })
    })
    const links = page.locator('article a')
    const firstHref = await links.first().getAttribute('href')
    const firstText = await links.first().textContent()
    await links.first().click({ button: 'right' })
    await page.waitForFunction(() => true)
    await page.waitForTimeout(25)
    assert.deepEqual(menus[0], { href: firstHref, text: firstText.trim() })
    assert.equal(opened.length, 0, '右键不能触发文件打开')
    const nested = await page.evaluate(async () => {
      const article = document.querySelector('article')
      const extra = document.createElement('div')
      extra.innerHTML = '<a href="https://example.com/report"><strong>网页链接</strong></a><span>普通文字</span>'
      article.append(extra)
      const nested = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      extra.querySelector('strong').dispatchEvent(nested)
      const plain = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      extra.querySelector('span').dispatchEvent(plain)
      extra.remove()
      return [nested.defaultPrevented, plain.defaultPrevented]
    })
    assert.deepEqual(nested, [true, false], '仅链接右键应显示菜单，支持嵌套文字')
    await page.waitForTimeout(25)
    assert.deepEqual(menus[1], { href: 'https://example.com/report', text: '网页链接' })
    const count = await links.count()
    const expected = source ? count : 1
    for (let index = 0; index < expected; index += 1) {
      await links.nth(index).click()
      await page.waitForTimeout(25)
    }
    assert.equal(opened.length, expected)
    assert.equal(await page.locator('#error').textContent(), '')
    if (!source) {
      await links.nth(1).click()
      await page.waitForFunction(() => document.querySelector('#error').textContent.includes('不存在'))
    }
    const anchors = await page.evaluate(() => {
      const article = document.querySelector('article')
      article.innerHTML = '<h2>测试章节</h2><h2>测试章节</h2><h2>Hello, World!</h2><a href="#测试章节-1">章节</a>'
      article.querySelector('a').click()
      const result = [links.findDocumentAnchor(article, '测试章节') === article.children[0],
        links.findDocumentAnchor(article, '测试章节-1') === article.children[1],
        links.findDocumentAnchor(article, 'hello-world') === article.children[2],
        links.findDocumentAnchor(article, '不存在') === null, window.lastAnchor === '测试章节-1']
      cleanup()
      cleanupMenu()
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      article.querySelector('a').dispatchEvent(event)
      result.push(!event.defaultPrevented)
      return result
    })
    assert(anchors.every(Boolean), '中文、重复标题、英文标题和缺失章节应正确处理')
    console.log(`通过：${expected} 个文件链接、右键菜单、章节定位、点击拦截${source ? '，真实文件路径均存在' : '及不存在文件提示'}`)
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
