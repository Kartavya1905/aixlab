// Adds your recorded voice to the silent video. Usage: node submission/video/add-voice.mjs path/to/voice.m4a
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = (name) => fileURLToPath(new URL(name, import.meta.url));
const [voice, out = here('AIxLab_Final_Demo.mp4')] = process.argv.slice(2);
if (!voice) throw new Error('Give the path of your recording');
const video = here('AIxLab_Final_Demo_SILENT_V3.mp4');
const seconds = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));
const length = seconds(video);
if (seconds(voice) > length + 1) console.warn(`Your recording is longer than the video (${length.toFixed(0)} s). The end will be cut off.`);
// Even loudness for YouTube; silence fills the rest, so the picture is never cut short.
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', video, '-i', voice, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
  '-af', 'highpass=f=80,loudnorm=I=-14:TP=-1.5:LRA=11,apad', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(length), '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log(`${out}: ${seconds(out).toFixed(1)} s`);
