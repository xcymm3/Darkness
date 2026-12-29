import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

export function encode(out, dir, id, n, finalDelay = 4) {
  const file = join(out, id + '.gif')
  execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-threads',
    '2',
    '-framerate',
    '25',
    '-i',
    join(dir, '%03d.png'),
    '-frames:v',
    String(n),
    '-filter_complex',
    '[0:v]split[s][a];[s]palettegen=stats_mode=full:max_colors=256:reserve_transparent=1[p];[a][p]paletteuse=dither=none:diff_mode=rectangle',
    '-loop',
    '0',
    '-final_delay',
    String(finalDelay),
    file,
  ])
  const details = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=width,height,duration:frame=pts_time',
      '-of',
      'json',
      file,
    ]),
  )
  const pixels = details.streams[0]
  assert.equal(pixels.width, 1536)
  assert.equal(pixels.height, 424)
  assert.equal(details.frames.length, n)
  for (const [i, f] of details.frames.entries()) assert(Math.abs(Number(f.pts_time) - i / 25) < 0.001)
  assert(Math.abs(Number(pixels.duration) - (n - 1) / 25 - finalDelay / 100) < 0.001)
  assert(readFileSync(file).includes(Buffer.from('NETSCAPE2.0\x03\x01\x00\x00', 'ascii')))
  console.log(id, n, 'frames at 25 fps,', Number(pixels.duration), 'seconds')
}
