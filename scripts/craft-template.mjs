// The QQ SDK and config exporter belong to the Craft template. Fetch the published
// archive without installing its IDE, executing scripts, or bringing in editor dependencies.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const version = '0.1.37'
const integrity = '8n0oa7EdsJQgk3455ySSkapU3PxbgRyXGx1KfTt137Lz3yXDmm6SGp0DVVpZvwbKRSGLX+6EDg8w9t7x9jkf+w=='

export function ensureCraftTools(project) {
  const runtime = join(project, 'runtime')
  const scripts = join(project, 'scripts')
  if (
    existsSync(join(runtime, 'lightgame/1.1.0/release.json')) &&
    existsSync(join(scripts, 'config-export.mjs'))
  )
    return
  if (existsSync(runtime) || existsSync(scripts))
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
    execFileSync('tar', [
      '-xzf',
      archive,
      '-C',
      project,
      '--strip-components=5',
      prefix + 'runtime',
      prefix + 'scripts',
    ])
  } finally {
    if (existsSync(archive)) unlinkSync(archive)
    rmdirSync(stage)
  }
}
