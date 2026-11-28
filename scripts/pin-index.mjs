#!/usr/bin/env node
// Pin a version in market/index.json to the commit that carries it.
//
// A Git-sourced index entry must name a 40-hex commit, and that commit can only
// be known after the push. So the release order is:
//
//   node scripts/publish-github.mjs --message "…"   # push the content
//   node scripts/pin-index.mjs 2.3.0 <head-sha>     # pin it (adds or updates)
//   node scripts/publish-github.mjs --message "market: pin 2.3.0"
//
// Usage: node scripts/pin-index.mjs <version> <commit> [--timestamp <unix>]

import { readFileSync, writeFileSync } from 'node:fs'

const [version, commit] = process.argv.slice(2)
const tsFlag = process.argv.indexOf('--timestamp')
const timestamp = tsFlag >= 0 ? Number(process.argv[tsFlag + 1]) : Math.floor(Date.now() / 1000)

if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version ?? '')) { console.error('usage: node scripts/pin-index.mjs <version> <commit>'); process.exit(1) }
if (!/^[0-9a-f]{40}$/.test(commit ?? '')) { console.error('commit must be a 40-hex sha'); process.exit(1) }

const path = new URL('../market/index.json', import.meta.url)
const index = JSON.parse(readFileSync(path, 'utf8'))
const engine = '>=0.2.2-rc.3'

for (const plugin of index.plugins) {
  const existing = plugin.versions.find((v) => v.version === version)
  if (existing) {
    existing.source = { type: 'git', url: existing.source?.url ?? plugin.repository?.url?.replace(/\.git$/, ''), commit }
    console.log(`updated ${plugin.name}@${version} -> ${commit.slice(0, 10)}`)
  } else {
    plugin.versions.unshift({
      version,
      publishTimestamp: timestamp,
      source: { type: 'git', url: plugin.repository?.url?.replace(/\.git$/, ''), commit },
      engines: { dsh: engine },
    })
    console.log(`added ${plugin.name}@${version} -> ${commit.slice(0, 10)}`)
  }
  plugin.versions.sort((a, b) => {
    const pa = a.version.split('-')[0].split('.').map(Number)
    const pb = b.version.split('-')[0].split('.').map(Number)
    return pb[0] - pa[0] || pb[1] - pa[1] || pb[2] - pa[2]
  })
}

writeFileSync(path, JSON.stringify(index, null, 2) + '\n')
console.log('market/index.json written')
