// The edit list of the demo video: which part of which recording is shown, and the caption under it.
// Usage: node submission/video/edit.mjs > build/video/edit.json, then node submission/video/build.mjs build/video/edit.json out.mp4
const RAW = 'build/video/raw/';
const a = (from, to, crop, caption, more = {}) => ({ source: `${RAW}a1.mkv`, from, to, crop, caption, ...more });
const b = (from, to, crop, caption, more = {}) => ({ ...a(from, to, crop, caption, more), source: `${RAW}a2.mkv` });
const c = (from, to, crop, caption, more = {}) => ({ ...a(from, to, crop, caption, more), source: `${RAW}a3.mkv` });
const BLUE = '0x9EC5FF', GREY = '0xB8C4D9';
const chat = (y) => [1928, y, 612, 620];

const segments = [
  { length: 13, card: [
    { text: 'AIxLab', size: 120, y: 300, bold: true }, { text: 'Decision Discovery for Teams', size: 52, y: 460, color: BLUE, from: 0.6 },
    { text: 'Teams have information. What they often lack is a clear way to determine\nwhat they should learn before making an important decision.', size: 42, y: 620, from: 2.5 },
    { text: 'Northstar is a fictional company. All data shown is made up.', size: 28, y: 1000, color: GREY, from: 0.6 }] },
  // Decision
  a(1, 9, [14, 100, 1560, 800], 'Purchase requests take nine days. Add an approver, or a checklist?', { speed: 0.8 }),
  a(13, 20.5, [40, 745, 900, 461], 'AIxLab opens on the Jira work item'),
  a(31, 34.3, [40, 430, 980, 502], 'It finds connected Jira work and Confluence pages', { speed: 0.5 }),
  a(56, 63, chat(330), 'Rovo suggests options and explanations', { side: 'Rovo reads the\nconnected work\nand suggests options.' }),
  a(76, 80, chat(230), 'Every suggestion names its evidence', { side: 'The evidence is the\nlinked Confluence page.\n\nA person confirms\nbefore it is saved.', speed: 0.6 }),
  a(104.5, 110.1, [14, 430, 1560, 800], 'The team edits and confirms. Nothing is used until then.', { speed: 0.7 }),
  a(127, 137, [40, 275, 1366, 700], 'The team scores each option under each explanation'),
  // Consequential unknown
  a(140, 143.5, [14, 200, 1560, 800], 'The question that could change the decision'),
  a(143.5, 153.5, [40, 262, 1010, 518], 'The question that could change the decision', { speed: 0.72 }),
  a(162.6, 167, [14, 225, 1600, 820], 'Calculated from the team’s own estimates, not by AI', { speed: 0.45 }),
  a(181, 188, [40, 480, 940, 482], 'An earlier test on another work item is offered, with its limits'),
  // Experiment
  a(242.5, 249, [40, 385, 1140, 584], 'Rovo suggests three small ways to find out'),
  a(269, 276.5, [40, 245, 1240, 636], 'What could each test tell us, and what would it cost?'),
  a(336.2, 342.5, [40, 370, 1000, 512], 'One test is worth running first', { speed: 0.65 }),
  a(348, 350.6, [40, 590, 1120, 574], 'Another teaches slightly more, but costs too much', { speed: 0.4 }),
  // Execution
  a(365, 373, [14, 350, 1590, 815], 'The AIxLab agent is assigned in Jira'),
  a(415.8, 417.4, chat(400), 'The agent recommends the test and waits', { side: 'The agent does the\nplanning.\n\nA person decides.', speed: 0.2 }),
  a(421.5, 426, chat(600), 'Nothing is created without approval', { side: 'Reply: approve' }),
  a(436, 441, chat(180), 'Approved. The agent creates the Jira work.', { side: 'The work is\nin TD-31.', speed: 0.75 }),
  a(464.5, 471.5, [14, 380, 1590, 815], 'One work item and four steps, created after approval', { speed: 0.9 }),
  // Learning
  a(501, 508, [40, 340, 1230, 631], 'The team records what happened (made-up result)'),
  a(512, 521, [40, 330, 940, 482], 'The test changed the decision', { speed: 0.8 }),
  a(523.5, 529, [40, 390, 920, 472], 'What the team believes now, before and after', { speed: 0.65 }),
  a(532, 540, [40, 430, 940, 482], 'And now AIxLab says: act now', { speed: 0.8 }),
  // Second example
  { length: 4.5, card: [{ text: 'The same engine, a different decision', size: 64, y: 440, bold: true }, { text: 'Improving activation before a product launch', size: 42, y: 560, color: BLUE, from: 0.5 }] },
  b(1, 8, [14, 100, 1560, 800], 'Is onboarding too complicated, or is the value unclear?'),
  b(135.6, 142.5, [40, 262, 1010, 518], 'A new decision, and a new question that could change it'),
  b(266, 274.5, [40, 430, 1440, 738], 'Data the team already has beats a new A/B test'),
  c(11, 20.5, [40, 225, 1050, 538], 'Either result leads to a clear action', { speed: 0.9 }),
  // Integrations
  c(84, 91.5, [40, 250, 1430, 733], 'Jira, Confluence and Teamwork Graph relations, live in production'),
  { length: 10, card: [
    { text: 'The same answer through MCP', size: 56, y: 170, bold: true }, { text: 'aixlab_compare_experiments  ·  TD-29', size: 38, y: 290, color: BLUE, from: 0.5 },
    { text: 'Run “Onboarding funnel analysis” first.', size: 44, y: 420, from: 1 },
    { text: 'Onboarding funnel analysis: 11.125 points after costs', size: 40, y: 530, from: 1.6 }, { text: 'Value proposition A/B test: 5.125 points after costs', size: 40, y: 600, from: 1.6 },
    { text: 'The panel shows the same numbers: 11.1 and 5.1', size: 40, y: 740, color: BLUE, from: 3 },
    { text: 'Shown as text. Reply received from the production MCP server on 22 December 2026.', size: 28, y: 1000, color: GREY, from: 0.5 }] },
  { length: 12, card: [
    { text: 'Built on Atlassian Forge', size: 60, y: 150, bold: true },
    { text: 'Jira: the decision and the test live on the work item', size: 40, y: 320, from: 0.6 }, { text: 'Confluence: linked pages become evidence', size: 40, y: 400, from: 1.2 },
    { text: 'Rovo: suggests options and tests that people confirm', size: 40, y: 480, from: 1.8 }, { text: 'Agent in Jira: plans the test and waits for approval', size: 40, y: 560, from: 2.4 },
    { text: 'Teamwork Graph: finds related work', size: 40, y: 640, from: 3 }, { text: 'MCP: read-only tools for other AI clients', size: 40, y: 720, from: 3.6 },
    { text: 'All six were used live in the production app on our own test site.', size: 28, y: 1000, color: GREY, from: 0.6 }] },
  { length: 12, card: [
    { text: 'AI gives teams answers.', size: 60, y: 330, bold: true }, { text: 'AIxLab helps them decide which questions are worth answering.', size: 50, y: 440, color: BLUE, from: 1.5 },
    { text: 'AIxLab', size: 84, y: 640, bold: true, from: 4 }, { text: 'Decision Discovery for Teams', size: 36, y: 760, from: 4 }] },
];
console.log(JSON.stringify({ fade: 0.4, segments }, null, 1));
