// #12 launch boundary: no public release contract exists yet. A local JSON file
// cannot approve itself. #13 must replace this sentinel with a protected,
// independently validated registry/manifest projection, not flip a boolean.
export const PENDING_SCHEMA = "nihonmetrics.publisher-awaiting-release.v1";

export function classifyReleaseIndex(candidate) {
  if (candidate === null || typeof candidate !== "object" || Array.isArray(candidate)) return "unavailable";
  const keys = Object.keys(candidate).sort();
  if (keys.length !== 2 || keys[0] !== "releases" || keys[1] !== "schema") return "unavailable";
  if (candidate.schema !== PENDING_SCHEMA || !Array.isArray(candidate.releases)) return "unavailable";
  // Even a plausible-looking nonempty manifest is denied until #13 supplies
  // exact source rights, semantic and artifact verification at build time.
  return candidate.releases.length === 0 ? "pending" : "unavailable";
}

export async function readReleaseStatus(fetcher) {
  try {
    const response = await fetcher(new URL("./release-index.json", import.meta.url), {
      cache: "no-store", credentials: "same-origin", redirect: "error"
    });
    if (!response.ok) return "unavailable";
    return classifyReleaseIndex(await response.json());
  } catch {
    return "unavailable";
  }
}
