/**
 * Reads TRUST_PROXY for Express's "trust proxy" setting. Set it only when
 * the API runs behind a reverse proxy (nginx, a load balancer, an ingress)
 * that sets X-Forwarded-For and X-Forwarded-Proto:
 *
 * - unset, empty or "false": no proxy; the connection's address is the
 *   client's, and X-Forwarded-* headers are ignored
 * - a number, e.g. "1": trust that many proxies in front of the API
 * - addresses or subnets, e.g. "loopback" or "10.0.0.0/8, 172.16.0.0/12":
 *   trust proxies with those addresses
 * - "true": trust every hop. Unsafe unless only the proxy can reach the API,
 *   since clients could then forge their address
 */
export function parseTrustProxy(
  raw: string | undefined,
): boolean | number | string | undefined {
  const value = raw?.trim();
  if (!value || value === 'false') {
    return undefined;
  }
  if (value === 'true') {
    return true;
  }
  if (/^\d+$/.test(value)) {
    return Number(value);
  }
  return value;
}
