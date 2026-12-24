// acme.example.com → "acme", acme.localhost → "acme", example.com → null.
export function getTenantFromHost(hostname = window.location.hostname) {
  const parts = hostname.toLowerCase().split(".");
  if (parts.length >= 3) return parts[0];
  if (parts.length === 2 && parts[1] === "localhost") return parts[0];
  return null;
}

// The bare domain the workspaces live under, e.g. "localhost:5173".
export function baseHost({ hostname, port } = window.location) {
  const tenant = getTenantFromHost(hostname);
  const base = tenant ? hostname.split(".").slice(1).join(".") : hostname;
  return port ? `${base}:${port}` : base;
}

export function workspaceUrl(subdomain) {
  return `${window.location.protocol}//${subdomain}.${baseHost()}/`;
}
