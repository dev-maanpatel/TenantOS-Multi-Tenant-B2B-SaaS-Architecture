// Higher number = more privilege.
export const ROLES = { member: 1, manager: 2, admin: 3 };

export function hasRole(userRole, minimumRole) {
  return (ROLES[userRole] ?? 0) >= (ROLES[minimumRole] ?? Infinity);
}
