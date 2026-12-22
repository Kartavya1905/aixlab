// Reads the text behind evidence ids, as the current user, for the language model.
import api, { route } from '@forge/api';

const MAX_ITEMS = 10;
const MAX_CHARS = 1500;

interface Node { type?: string; text?: string; content?: Node[] }

/** Plain text from an Atlassian Document Format tree. */
export function plainText(node: Node | null | undefined): string {
  if (!node) return '';
  if (node.type === 'hardBreak') return '\n';
  const inner = node.text ?? (node.content ?? []).map(plainText).join('');
  return ['paragraph', 'heading', 'listItem', 'tableRow'].includes(node.type ?? '') ? `${inner.trimEnd()}\n` : inner;
}

async function readOne(id: string): Promise<string> {
  const [kind, value = ''] = id.split(/:(.*)/s);
  if (!/^\d+$/.test(value)) return ''; // goals and other graph objects have no body to read
  if (kind === 'jira') {
    const response = await api.asUser().requestJira(route`/rest/api/3/issue/${value}?fields=description,status`);
    if (!response.ok) return '';
    const { fields } = await response.json();
    return `Status: ${fields.status?.name ?? 'unknown'}. ${plainText(fields.description)}`;
  }
  if (kind === 'confluence') {
    const response = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${value}?body-format=atlas_doc_format`);
    if (!response.ok) return '';
    return plainText(JSON.parse((await response.json()).body?.atlas_doc_format?.value ?? 'null'));
  }
  return '';
}

/** Unreadable items are left out: missing text must never stop a suggestion. */
export async function readDetails(ids: string[]): Promise<Record<string, string>> {
  const found = await Promise.all(ids.slice(0, MAX_ITEMS).map(async (id) => [id, await readOne(id).catch(() => '')] as const));
  return Object.fromEntries(found.filter(([, t]) => t.trim()).map(([id, t]) => [id, t.trim().slice(0, MAX_CHARS)]));
}
