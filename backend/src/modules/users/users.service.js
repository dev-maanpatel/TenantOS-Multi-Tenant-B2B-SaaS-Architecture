import bcrypt from "bcryptjs";
import { HttpError } from "../../core/httpError.js";
import { parse } from "../../core/validate.js";
import { publicUser, userRepository } from "./users.repository.js";
import { newUserSchema, roleSchema } from "./users.schema.js";

export const userService = {
  list: (tenantId) => userRepository.list(tenantId).map(publicUser),

  // The people anyone in the workspace may see, e.g. to pick an assignee.
  directory: (tenantId) =>
    userRepository.list(tenantId).map(({ id, name, role }) => ({ id, name, role })),

  async create(tenantId, body) {
    const { email, name, role = "member", password } = parse(newUserSchema, body);
    // Hash first: nothing can run between the duplicate check and the insert.
    const passwordHash = await bcrypt.hash(password, 10);
    if (userRepository.findByEmail(tenantId, email)) {
      throw HttpError.conflict("That email is already in use");
    }
    return publicUser(userRepository.create(tenantId, { email, name, role, passwordHash }));
  },

  // Admins can't demote or remove themselves, so a tenant always keeps an admin.
  changeRole(tenantId, actor, id, body) {
    const { role } = parse(roleSchema, body);
    if (id === actor.id) throw HttpError.badRequest("You cannot change your own role");
    const user = userRepository.update(tenantId, id, { role });
    if (!user) throw HttpError.notFound("User not found");
    return publicUser(user);
  },

  remove(tenantId, actor, id) {
    if (id === actor.id) throw HttpError.badRequest("You cannot remove yourself");
    if (!userRepository.remove(tenantId, id)) throw HttpError.notFound("User not found");
  }
};
