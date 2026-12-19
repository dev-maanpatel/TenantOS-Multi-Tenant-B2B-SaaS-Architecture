export function getTenantFromHost() {
  const parts = window.location.hostname.toLowerCase().split(".");

  // Supports acme.example.com and acme.localhost for local demos.
  if (parts.length >= 3) return parts[0];
  if (parts.length === 2 && parts[1] === "localhost") return parts[0];
  return null;
}
