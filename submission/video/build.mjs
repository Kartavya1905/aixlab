// Builds the silent demo video from raw screen recordings. Usage: node submission/video/build.mjs edit.json out.mp4
// Each segment is either a title card or a cut of a recording, with a short caption below the picture.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { promisify } from 'node:util';
const run = promisify(execFile);
const [edit, out] = process.argv.slice(2);
const { segments, fade = 0.4 } = JSON.parse(readFileSync(edit, 'utf8'));
const dir = 'build/video/parts'; mkdirSync(dir, { recursive: true });
const FPS = 30, BG = '0x0B1F3F', FONT = 'C\\:/Windows/Fonts/segoeui.ttf', BOLD = 'C\\:/Windows/Fonts/seguisb.ttf';
let n = 0; const filterVersion = 3;
/** Text goes through a file, so quotes and colons need no escaping. */
const draw = (text, { size, y, x = '(w-text_w)/2', color = 'white', font = FONT, from = 0, align = 'C' }) => {
  const file = `${dir}/t${n++}.txt`; writeFileSync(file, text);
  return `drawtext=fontfile='${font}':textfile='${file}':expansion=none:fontsize=${size}:fontcolor=${color}:line_spacing=14:x=${x}:y=${y}:text_align=${align}:alpha='min(1,max(0,(t-${from})/0.5))'`;
};
const encode = ['-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-an'];
const jobs = segments.map((s, i) => {
  const file = `${dir}/${String(i).padStart(2, '0')}.mp4`;
  if (s.card) {
    const filters = s.card.map((l) => draw(l.text, { size: l.size ?? 44, y: l.y, color: l.color, font: l.bold ? BOLD : FONT, from: l.from }));
    return { file, length: s.length, args: ['-f', 'lavfi', '-i', `color=${BG}:s=1920x1080:r=${FPS}:d=${s.length}`, '-vf', filters.join(','), ...encode, file] };
  }
  const speed = s.speed ?? 1, length = s.hold ? s.length : (s.to - s.from) / speed + (s.freeze ?? 0);
  const [x, y, w, h] = s.crop; // region of the recording to show, 1920:1000 shaped
  const filters = [`crop=${w}:${h}:${x}:${y}`, s.side ? 'scale=1920:984:flags=lanczos:force_original_aspect_ratio=decrease' : 'scale=1920:984:flags=lanczos:force_original_aspect_ratio=increase,crop=1920:984', `pad=1920:1080:${s.side ? 'ow-iw-40' : '(ow-iw)/2'}:0:${BG}`, `setpts=(PTS-STARTPTS)/${speed}`, `fps=${FPS}`,
    ...(s.hold ? [`tpad=stop_mode=clone:stop_duration=${s.length}`] : []),
    ...(s.freeze ? [`tpad=stop_mode=clone:stop_duration=${s.freeze + 0.1}`] : []), // keep the last picture while the voice finishes
    ...(s.side ? [draw(s.side, { size: 46, x: 90, y: '(984-text_h)/2', font: BOLD, align: 'L' })] : []),
    draw(s.caption, { size: 38, y: 984 + 27, font: BOLD })];
  return { file, length, args: ['-ss', String(s.from), '-t', String(s.hold ? 0.2 : s.to - s.from), '-i', s.source, '-vf', filters.join(','), '-t', String(length), ...encode, file] };
});
// A part is made again only when its cut, crop or text changed.
const made = async (j, i) => {
  const key = JSON.stringify([segments[i], filterVersion]), note = `${j.file}.json`;
  if (existsSync(j.file) && existsSync(note) && readFileSync(note, 'utf8') === key) return;
  await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...j.args]); writeFileSync(note, key);
};
for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j, k) => made(j, i + k)));
let at = 0, last = '0:v'; const chain = [], timeline = [];
jobs.forEach((j, i) => {
  timeline.push({ start: +at.toFixed(2), length: +j.length.toFixed(2), what: segments[i].caption ?? segments[i].card[0].text });
  if (i) { chain.push(`[${last}][${i}:v]xfade=transition=fade:duration=${fade}:offset=${at.toFixed(3)}[v${i}]`); last = `v${i}`; }
  at += j.length - (i < jobs.length - 1 ? fade : 0);
});
await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...jobs.flatMap((j) => ['-i', j.file]), ...(chain.length ? ['-filter_complex', chain.join(';')] : []), '-map', chain.length ? `[${last}]` : '0:v',
  '-r', String(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out], { maxBuffer: 1e8 });
writeFileSync('build/video/timeline.json', JSON.stringify({ total: +at.toFixed(2), timeline }, null, 1));
console.log('seconds', at.toFixed(1));
