/**
 * The agent's only route to data: the public REST API, called with the signed-in
 * user's own token, so every authorization and validation rule still applies.
 */
export function createApiClient(baseUrl, authorization) {
  const calls = [];
  return {
    calls,
    async get(path, params = {}) {
      const url = new URL(`/api${path}`, baseUrl);
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) url.searchParams.set(key, value);
      }
      calls.push(`GET ${url.pathname}${url.search}`);
      const response = await fetch(url, { headers: { authorization }, signal: AbortSignal.timeout(10_000) });
      const body = await response.json();
      if (!response.ok) throw new Error(`Report API returned ${response.status}: ${body.error}`);
      return body;
    },
  };
}
