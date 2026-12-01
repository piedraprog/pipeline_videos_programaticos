import { execFileSync } from 'node:child_process';
import { FF } from './bin.mjs';

// Raw H.264 clips have no container timestamps. Regenerate them at the intended
// constant frame rate and bound the mux to the plan duration, not audio EOF.
export function muxCanvas({ stream, audioFile, output, fps, duration }) {
  const silent = !audioFile;
  const input = ['-fflags', '+genpts', '-f', 'h264', '-framerate', String(fps), '-i', stream];
  const audio = silent ? [] : ['-i', audioFile];
  const maps = silent ? ['-map', '0:v', '-an'] : ['-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k'];
  execFileSync(FF, ['-y', '-loglevel', 'error', ...input, ...audio, ...maps, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-fps_mode', 'cfr', '-r', String(fps), '-t', String(duration), '-movflags', '+faststart', output], { stdio: 'inherit' });
}
