/**
 * Convert the CORS environment value into Nest's allowed-origin setting.
 *
 * @param corsOrigin - A comma-separated list of origins, or `*`.
 * @returns Explicit allowed origins or true for an intentional wildcard.
 */
export function getCorsOrigins(corsOrigin: string): true | string[] {
  if (corsOrigin.trim() === '*') {
    return true;
  }

  return corsOrigin
    .split(',')
    .map(/** Projects each entry using `origin.trim()`. */ (origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Build the cross-origin settings of the HTTP API.
 *
 * @param corsOrigin - Configured comma-separated origins, or a wildcard.
 * @returns Permitted origins and every method of the API. Without explicit methods, Fastify permits no changes.
 */
export function getCorsOptions(corsOrigin: string): { methods: string[]; origin: true | string[] } {
  return { methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'], origin: getCorsOrigins(corsOrigin) };
}
