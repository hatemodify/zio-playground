import { z } from 'zod';

const indexKey = 'kidsedu-profiles';
const idSchema = z.union([z.literal('main'), z.string().uuid()]);
const indexSchema = z.object({ current: idSchema, ids: idSchema.array() });
function index() {
  const initial = { current: 'main', ids: ['main'] };
  try {
    return indexSchema.parse(JSON.parse(localStorage.getItem(indexKey) ?? 'null'));
  } catch {
    return initial;
  }
}

// Fix the namespace for the life of this tab. Switching in another tab must
// never redirect an in-flight save to a different child.
export const profileId = index().current;
export function profileKey(section: string, id = profileId) {
  return 'kidsedu-' + section + (id === 'main' ? '' : ':' + id);
}
export function profileList() {
  return index().ids.map((id) => {
    let name = '';
    try {
      name = JSON.parse(localStorage.getItem(profileKey('progress', id)) ?? 'null')?.state?.nickname ?? '';
    } catch {
      /* A damaged profile must not hide the other ones. */
    }
    return { id, name: typeof name === 'string' ? name : '' };
  });
}
export function switchProfile(id: string) {
  const { ids } = index();
  if (!ids.includes(id)) throw new Error('Unknown profile');
  localStorage.setItem(indexKey, JSON.stringify({ current: id, ids }));
  location.replace('/');
}

export function addProfile(sections: Record<string, unknown>, identity?: string) {
  const id = crypto.randomUUID();
  const keys: string[] = [];
  try {
    for (const [section, state] of Object.entries(sections)) {
      const key = profileKey(section, id);
      localStorage.setItem(key, JSON.stringify({ state, version: 1 }));
      keys.push(key);
    }
    if (identity) {
      localStorage.setItem(profileKey('identity', id), identity);
      keys.push(profileKey('identity', id));
    }
    const { ids } = index();
    localStorage.setItem(indexKey, JSON.stringify({ current: id, ids: [...ids, id] }));
  } catch (error) {
    keys.forEach((key) => localStorage.removeItem(key));
    throw error;
  }
  location.replace('/');
}
