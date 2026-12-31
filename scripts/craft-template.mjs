// The QQ SDK and config exporter belong to the Craft template. Fetch the published
// archive without installing its IDE, executing scripts, or bringing in editor dependencies.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const version = '0.1.38'
const integrity = 'EQKG01pCLZbzQbOcjEDBwaqNswi4/KpV5bqUZ9cCeW++uXox0bg6AobFltFyXuOqrTSzfLiA+7+Kryql0hqLKQ=='

export function ensureCraftTools(project) {
  const runtime = join(project, 'runtime')
  const scripts = join(project, 'scripts')
  const modules = join(project, 'src/skill-modules/platform-services')
  const installed = join(modules, 'installed.json')
  const templateReady =
    existsSync(join(runtime, 'lightgame/1.1.0/release.json')) &&
    existsSync(join(scripts, 'config-export.mjs'))
  const added = existsSync(installed) ? JSON.parse(readFileSync(installed,'utf8')).modules : []
  const hasBoard = ['leaderboard','save'].every(name=>added.includes(name) && existsSync(join(modules,name+'.mjs')))
  if (templateReady && hasBoard) return
  if (!hasBoard && existsSync(modules))
    throw Error('已有 Craft 平台模块，请按 craft/darkness/README.md 升级云存档模块，保留自定义代码')
  if (!templateReady && (existsSync(runtime) || existsSync(scripts)))
    throw Error('Craft 模板不完整。请恢复到新目录，保留原工程。')
  if (!process.env.npm_execpath) throw Error('首次恢复请使用 npm run sync:craft 或 npm run restore:craft')
  const stage = mkdtempSync(join(tmpdir(), 'darkness-craft-'))
  const archive = join(stage, 'craft_eco-craft-mcp-' + version + '.tgz')
  try {
    console.log('Restoring Craft tools from @craft_eco/craft-mcp@' + version)
    execFileSync(
      process.execPath,
      [
        process.env.npm_execpath,
        'pack',
        '@craft_eco/craft-mcp@' + version,
        '--ignore-scripts',
        '--registry=https://registry.npmjs.org',
        '--pack-destination',
        stage,
        '--silent',
      ],
      { stdio: 'inherit' },
    )
    if (createHash('sha512').update(readFileSync(archive)).digest('base64') !== integrity)
      throw Error('Craft 官方模板 SHA-512 校验失败，已停止解包')
    const prefix = 'package/resources/templates/js/project/'
    if (!templateReady) execFileSync('tar', [
      '-xzf',
      archive,
      '-C',
      project,
      '--strip-components=5',
      prefix + 'runtime',
      prefix + 'scripts',
    ])
    if (!hasBoard) {
      const skill = 'package/resources/targets/codex/js/js/context/skills/platform-services'
      execFileSync('tar', ['-xzf', archive, '-C', stage, skill + '/scripts', skill + '/assets/modules'])
      execFileSync(process.execPath, [
        join(stage, skill, 'scripts/install.mjs'), '--project', project, '--modules', 'leaderboard,save',
      ], { stdio: 'inherit' })
    }
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}
