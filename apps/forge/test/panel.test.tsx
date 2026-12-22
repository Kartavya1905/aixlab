// @vitest-environment jsdom
// Mounts the real panel over the real request handlers and in-memory storage, and uses it the way a person does.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import * as bridge from '../ui/dev/bridge';
import { Panel } from '../ui/src/Panel';

vi.mock('@forge/bridge', () => import('../ui/dev/bridge'));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settle = (ms = 400) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
const button = (label: string) => Array.from(document.querySelectorAll('button')).find((b) => b.textContent === label);
const click = async (label: string) => { act(() => button(label)!.click()); await settle(); };
const decision = async () => ((await bridge.invoke('loadPanel', null)) as { data: { decision: { version: number; proposal: unknown } } }).data.decision;
const fill = (values: number[]) => act(() => document.querySelectorAll<HTMLInputElement>('input[type=number]').forEach((el, i) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(values[i]));
  el.dispatchEvent(new Event('input', { bubbles: true }));
}));
const open = async () => { document.body.innerHTML = '<div id="root"></div>'; act(() => createRoot(document.getElementById('root')!).render(<Panel />)); await settle(); };

beforeEach(open);

it('explains itself when a colleague saved first, and a waiting suggestion can be discarded', async () => {
  await click('Help us decide what to do next');
  await bridge.rovo.open({ prompt: 'options' });
  await settle(700);
  await open(); // as after reloading the page
  await click('Confirm these');
  fill([60, 40, 100, 20, 30, 90]);

  const { version } = await decision();
  await bridge.invoke('setEstimates', { requestId: crypto.randomUUID(), version, priors: { h1: 55, h2: 45 }, utilities: { a1: { h1: 90, h2: 20 }, a2: { h1: 30, h2: 90 } } });
  await click('Show what matters');
  await settle();
  expect(document.querySelector('[role=alert]')?.textContent).toMatch(/Someone else changed this decision/);

  await open();
  const choice = document.querySelector('.answer')!.textContent;
  await bridge.rovo.open({ prompt: 'options' });
  await settle(700);
  await open();
  expect(button('Confirm these')).toBeDefined();
  await click('Discard suggestion');
  expect((await decision()).proposal).toBeNull();
  expect(document.querySelector('.answer')!.textContent).toBe(choice);
}, 20_000);

it('recovers when evidence cannot be read and when Jira creates only part of the work', async () => {
  await settle(); // let the first load finish, so that it does not use up the fault
  bridge.faults.loadContext = 1;
  await open();
  await settle();
  act(() => Array.from(document.querySelectorAll('summary')).find((s) => s.textContent === 'Connected work')!.click());
  await click('Try again');
  expect(document.body.textContent).toContain('DEMO-2: New user interviews');

  await click('Experiment');
  await bridge.rovo.open({ prompt: 'find out' });
  await settle(700);
  await open();
  await click('Experiment');
  await click('Add estimates');
  fill([90, 10, 1, 1, 1]);
  await click('Compare');
  bridge.faults.create = 2;
  await click('Approve this test');
  await settle();
  expect(document.body.textContent).toContain('some Jira work is missing');
  await click('Decision');
  await click('Finish setting it up');
  await click('Create the missing work');
  expect(document.body.textContent).toContain('Jira work for this test (5)');
}, 20_000);
