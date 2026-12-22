// The edit list of the V3 demo video: which part of which recording is shown, and the caption under it.
// Usage: node submission/video/edit-v3.mjs > build/video/edit-v3.json, then node submission/video/build.mjs build/video/edit-v3.json out.mp4
const take = (file) => (from, to, crop, caption, more = {}) => ({ source: `build/video/raw/${file}.mkv`, from, to, crop, caption, ...more });
const v = take('v2a'), w = take('v2b'), old = take('a2'); // 2.6.0: purchase approvals (TD-41), product launch (TD-29). a2: TD-29 before its result was recorded.
const BLUE = '0x9EC5FF', GREY = '0xB8C4D9';
const chat = (y) => [1928, y, 612, 620];
const segments = [
  { length: 12.5, card: [
    { text: 'AIxLab', size: 120, y: 270, bold: true }, { text: 'Decision Discovery for Teams', size: 52, y: 430, color: BLUE, from: 0.6 },
    { text: 'What if your team knew which question was actually\nworth answering before making a decision?', size: 46, y: 620, from: 2.5 },
    { text: 'Northstar is a fictional company. All data and results shown are made up.', size: 28, y: 1000, color: GREY, from: 0.6 }] },
  // Decision and evidence
  v(1, 8.5, [14, 100, 1560, 800], 'Purchase requests take nine days. Add an approver, or a checklist?', { speed: 0.8 }),
  v(32, 39.5, [40, 745, 900, 461], 'AIxLab opens on the Jira work item'),
  v(51, 58, [40, 430, 980, 502], 'It finds connected Jira work and the linked Confluence page'),
  v(81, 87.5, chat(330), 'Rovo suggests options and explanations', { side: 'Rovo reads the\nconnected work\nand suggests options.' }),
  v(97, 102, chat(230), 'Every suggestion names its evidence', { side: 'The evidence is the\nlinked Confluence page.\n\nA person confirms\nbefore it is saved.', speed: 0.75 }),
  v(128.5, 134.4, [40, 440, 900, 640], 'The team edits and confirms. Nothing is used until then.', { speed: 0.8, side: 'People can\nchange anything\nbefore it\nis used.' }),
  v(163.5, 171, [40, 215, 1330, 682], 'The team scores each option under each explanation', { speed: 0.85 }),
  // Consequential unknown
  v(173.7, 187, [40, 262, 1010, 518], 'The question that could change the decision', { speed: 0.9 }),
  v(195.5, 203, [40, 440, 1200, 615], 'Calculated from the team’s own estimates, not by AI'),
  v(217.5, 225, [40, 380, 940, 482], 'Findings from earlier decisions are offered, with their limits'),
  // Experiment selection
  v(281.8, 289.8, [40, 385, 1140, 584], 'Rovo suggests small ways to find out'),
  v(317.5, 325.5, [40, 470, 1010, 518], 'What could the test tell us, and what would it cost?'),
  v(388.5, 398, [40, 425, 900, 758], 'Three tests compared, each after its own costs', { side: 'Worth, after costs:\n\n14.1  Request history\n 5.1  Interview\n 4.5  Checklist pilot' }),
  v(398, 406, [40, 420, 1010, 518], 'A person approves the test worth running'),
  // Approval, Jira and the agent
  v(425.5, 433, [40, 390, 940, 482], 'Approval creates the Jira work: one test, four steps', { speed: 0.85 }),
  v(604, 612, [14, 290, 1600, 820], 'Real Jira work items, with what each result would mean'),
  v(434.5, 442.5, [14, 100, 1590, 815], 'The AIxLab agent is assigned in Jira, like a teammate'),
  v(468, 476, chat(330), 'The agent tracks the test and waits for its result', { side: 'The agent knows which\ntest is running and\nwhat to ask for.\n\nPeople give the result.' }),
  // Result and learning
  v(494, 502, [40, 540, 960, 492], 'The team records what happened (made-up result)'),
  v(516, 525, [40, 245, 1010, 518], 'The test changed the decision'),
  v(529.7, 534.7, [40, 300, 940, 482], 'What the team believes now, before and after', { speed: 0.75 }),
  v(539, 548, [40, 290, 900, 800], 'Act now: another test would cost more than it could teach', { side: 'The best choice is now\na second approver:\n\n71 points\nagainst 36.8.' }),
  v(581, 590, chat(200), 'The agent explains the new decision and finishes', { side: 'Asked what to do now,\nthe agent reports the\nchanged decision and\ncloses its session.' }),
  // Second example
  { length: 4.5, card: [{ text: 'The same engine, a different decision', size: 64, y: 440, bold: true }, { text: 'Improving activation before a product launch', size: 42, y: 560, color: BLUE, from: 0.5 }] },
  w(0.5, 6, [14, 100, 1560, 800], 'Is onboarding too complicated, or is the value unclear?', { speed: 0.8 }),
  old(138, 145.5, [40, 262, 1010, 518], 'A new decision, and a new question that could change it'),
  old(266, 274, [40, 535, 900, 680], 'Data the team already has beats a new A/B test', { side: 'Worth, after costs:\n\n11.1  Funnel analysis\n 5.1  A/B test' }),
  w(49, 57, [40, 590, 1010, 518], 'The result changed this decision too (made-up result)'),
  w(27, 34, [40, 690, 940, 482], 'Another test would add 2.2 points but cost 8'),
  w(11, 16, [40, 540, 940, 482], 'So AIxLab says: act now'),
  // Integrations
  w(98, 108, [40, 310, 900, 738], 'Jira, Confluence and Teamwork Graph related work, live in production', { side: 'Each item says how\nit was found:\n\nJira links\nSimilar wording\nConfluence pages\nTeamwork Graph' }),
  { length: 13, card: [
    { text: 'Built on Atlassian Forge', size: 60, y: 130, bold: true },
    { text: 'Jira: the decision and the test live on the work item', size: 40, y: 290, from: 0.6 }, { text: 'Confluence: linked pages become evidence', size: 40, y: 370, from: 1.2 },
    { text: 'Rovo: suggests options and tests that people confirm', size: 40, y: 450, from: 1.8 }, { text: 'Rovo Agent in Jira: tracks the test and reports the decision', size: 40, y: 530, from: 2.4 },
    { text: 'Teamwork Graph: finds related work', size: 40, y: 610, from: 3 }, { text: 'MCP: read-only tools give other AI clients the same answers', size: 40, y: 690, from: 3.6 },
    { text: 'All six were used live in the production app on our test site. MCP was checked with a real client, not filmed.', size: 28, y: 1000, color: GREY, from: 0.6 }] },
  { length: 12, card: [
    { text: 'AI gives teams answers.', size: 60, y: 330, bold: true }, { text: 'AIxLab helps them decide which questions are worth answering.', size: 50, y: 440, color: BLUE, from: 1.5 },
    { text: 'AIxLab', size: 84, y: 640, bold: true, from: 4 }, { text: 'Decision Discovery for Teams', size: 36, y: 760, from: 4 }] },
];
console.log(JSON.stringify({ fade: 0.4, segments }, null, 1));
