# Video check, V3

File: `AIxLab_Final_Demo_SILENT_V3.mp4`, checked 22 December 2026. V3 is V2 with two shots cropped again. V2 was looked at from start to end, one frame for every two seconds. V3 was decoded in full and compared with V2 every half second: only shots 28 and 30 differ, and both were looked at.

| # | Check | Result |
|---|---|---|
| 1 | Under 5 minutes | Pass: 272.2 s (4:32) |
| 2 | Opens and decodes | Pass: no errors over 8166 frames |
| 3 | 1920x1080, 16:9, 30 fps, MP4 | Pass: H.264, yuv420p |
| 4 | No black or blank parts | Pass: none found by ffmpeg `blackdetect` |
| 5 | No missing or broken shots | Pass: 34 of 34 shots present |
| 6 | Interface not cut off where it matters | Pass: some close-ups crop neighbouring text on purpose |
| 7 | Text readable | Pass: close-ups enlarge the panel, small text has large call-outs |
| 8 | Smooth transitions | Pass: 0.4 s fades |
| 9 | Cursor visible in actions | Pass: small "Clicking" and "Typing" tags from the browser tool mark some actions |
| 10 | Purchase approvals correct | Pass: full path on TD-41, version 2.6.0 |
| 11 | Product launch correct | Pass: TD-29, see the note on shots 27 and 28 |
| 12 | Calculations correct | Pass: 52.5 and 50; 14.1, 5.1 and 4.5; 85% and 15%; 71 and 36.8 worked out by hand |
| 13 | Matches production | Pass: see the note on shots 27 and 28 |
| 14 | No invented integrations | Pass: Teamwork Graph shows related work only, with no goals claim. MCP is text only and says it was not filmed |
| 15 | Made-up data labelled | Pass: opening card, work item text, "Made-up data" labels and captions |
| 16 | No secrets or personal data | Pass: no email, address bar, other tabs or notifications. The site account's initials show as an avatar |
| 17 | Script matches the picture | Pass: made from the video's own shot times, each line fits its shot at 130 words a minute |
| 18 | No audio | Pass: video stream only |
| 19 | Voice can be added | Pass: `add-voice.mjs` tested with a test tone, video length unchanged |
| 20 | Contest rules | Pass: under 5 minutes, shows the working app, no music or outside material. It must be public on YouTube before submitting |

## Notes

- Shots 27 and 28 show TD-29 before its result was recorded. They were filmed earlier the same day on version 2.3 or 2.4. Everything else in the app shots is version 2.6.0.
- TD-41 to TD-46 were created for this recording. TD-23, TD-29 and TD-30 were not changed.
- Waiting time was cut out, and some shots play slightly slower than real time. The shot list gives every speed.
- Shots 28 and 30 no longer show the line "Add your estimates to see which test is worth running", because the tests in view were already evaluated. This was fixed by cropping. The app itself still shows that line (known minor issue).
- All scores are illustrative estimates for a fictional team, not verified business outcomes. The script says so at 1:16.9.
