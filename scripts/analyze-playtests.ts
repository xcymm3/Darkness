import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { downloads, parseDownloads } from './playtest-import.ts'
import { analyze, markdown } from './playtest-report.ts'

const input = process.argv[2]
if (!input) throw Error('用法 npm run analytics -- <Craft 下载文件或目录> [输出目录]')
const source = resolve(input)
const dest = resolve(
  process.argv[3] ?? join(statSync(source).isDirectory() ? source : dirname(source), 'analysis'),
)
const { studies, files, rejected, ordinary } = parseDownloads(downloads(source))
const report = analyze(studies)
console.log(
  '读取 %d 个文件，%d 份分享，%d 份普通存档已跳过，%d 份无法识别。',
  files,
  studies.length,
  ordinary,
  rejected,
)
if (!studies.length) {
  console.log('没有可分析的详细试玩记录。请检查存档版本、下载格式和分享状态。')
  process.exitCode = 2
} else {
  mkdirSync(dest, { recursive: true })
  writeFileSync(join(dest, 'playtests.md'), markdown(report))
  writeFileSync(join(dest, 'playtests.json'), JSON.stringify(report, null, 2))
  console.log('去重后 %d 个参与标识，%d 局。报告目录 %s', report.participants, report.runs, dest)
}
