// 旧Netlifyサイトの保存データ(Blobs)を、新しいサイトへコピーする。旧サイトのデータは変更しない。
// 使い方: node migrate.mjs        … 件数の確認だけ
//         node migrate.mjs --copy … 実際にコピー
import { getStore } from '@netlify/blobs'

const { OLD_SITE_ID, OLD_TOKEN, NEW_SITE_ID, NEW_TOKEN } = process.env
const copy = process.argv.includes('--copy')

if (!OLD_SITE_ID || !OLD_TOKEN || (copy && (!NEW_SITE_ID || !NEW_TOKEN))) {
  console.error('サイトIDかトークンが設定されていません')
  process.exit(1)
}
if (copy && OLD_SITE_ID === NEW_SITE_ID) {
  console.error('新旧のサイトIDが同じです')
  process.exit(1)
}

const STORES = ['users', 'apps', 'mcids', 'notices', 'support', 'events', 'skins', 'evidence', 'players', 'history', 'nations', 'objections', 'appeals', 'meta']
let failed = 0

for (const name of STORES) {
  try {
    const from = getStore({ name, siteID: OLD_SITE_ID, token: OLD_TOKEN })
    const { blobs } = await from.list()
    console.log(`${name}: ${blobs.length}件`)
    if (!copy) continue
    const to = getStore({ name, siteID: NEW_SITE_ID, token: NEW_TOKEN })
    for (const { key } of blobs) {
      const item = await from.getWithMetadata(key, { type: 'arrayBuffer' })
      if (!item) throw new Error(`読み込めません: ${key}`)
      await to.set(key, item.data, { metadata: item.metadata })
    }
    const after = await to.list()
    console.log(`  → 新サイト: ${after.blobs.length}件`)
  } catch (e) {
    failed++
    console.error(`${name}: 失敗 ${e.message}`)
  }
}

console.log(failed ? `${failed}種類で失敗しました` : copy ? 'コピーが完了しました' : '確認が完了しました')
process.exitCode = failed ? 1 : 0
