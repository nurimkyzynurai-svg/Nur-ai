import { readJSON, updateJSON } from './store.js'

// Each client's own saved data, one document per kind: userdata/<user id>/<key>.json.
//   brand     — Brand DNA answers and profile, niche, goal, language, platform
//   plans     — Content Plan campaigns and their produced days
//   dashboard — niche description and the Overview calendar
export const USER_DATA_KEYS = ['brand', 'plans', 'dashboard']

const nameOf = (user, key) => `userdata/${user.id}/${key}.json`

export async function getUserData(user) {
  const entries = await Promise.all(USER_DATA_KEYS.map(async (key) => [key, await readJSON(nameOf(user, key), null)]))
  return Object.fromEntries(entries)
}

/** Saves one kind of data. Returns { savedAt }. */
export async function saveUserData(user, key, value) {
  const savedAt = new Date().toISOString()
  await updateJSON(nameOf(user, key), null, () => ({ ...value, savedAt }))
  return { savedAt }
}
