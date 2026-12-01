import { expect, test } from 'bun:test';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FF } from '../engines/gsap/tools/bin.mjs';
import { muxCanvas } from '../engines/gsap/tools/mux-canvas.mjs';

function probe(file: string) {
  const result = spawnSync(FF, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const decoded = spawnSync(FF, ['-hide_banner', '-i', file, '-map', '0:v:0', '-f', 'null', '-'], { encoding: 'utf8' });
  const duration = /Duration: (\d+):(\d+):(\d+\.\d+)/.exec(result.stderr);
  const lastFrame = [...decoded.stderr.matchAll(/frame=\s*(\d+).*?time=(\d{2}:\d{2}:\d+\.\d+)/g)].at(-1);
  const [, hours, minutes, seconds] = /^(\d{2}):(\d{2}):(\d+\.\d+)$/.exec(lastFrame?.[2] ?? '') ?? [];
  return {
    duration: duration ? Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]) : 0,
    decodedDuration: hours ? Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) : 0,
    frames: Number(lastFrame?.[1] ?? 0),
    hasAudio: /Stream #\d+:\d+.*Audio:/.test(result.stderr),
  };
}

test('canvas mux preserves CFR duration and includes the requested music track', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canvas-mux-'));
  const stream = path.join(dir, 'clip.h264');
  const audio = path.join(dir, 'music.wav');
  const output = path.join(dir, 'result.mp4');
  const duration = 2;
  const fps = 30;
  try {
    execFileSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=320x180:r=30:d=2', '-frames:v', '60', '-c:v', 'libx264', '-f', 'h264', stream]);
    execFileSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', audio]);
    muxCanvas({ stream, audioFile: audio, output, fps, duration });

    const result = probe(output);
    expect(result.duration).toBeGreaterThanOrEqual(duration - 1 / fps);
    expect(result.duration).toBeLessThanOrEqual(duration + 1 / fps);
    // ffmpeg's progress timestamp is rounded to centiseconds; allow that display rounding too.
    expect(result.decodedDuration).toBeGreaterThanOrEqual(duration - 2 / fps);
    expect(result.frames).toBe(60);
    expect(result.hasAudio).toBe(true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
