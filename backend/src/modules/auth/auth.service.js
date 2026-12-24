import bcrypt from "bcryptjs";
import { HttpError } from "../../core/httpError.js";
import { field, parse } from "../../core/validate.js";
import { publicUser, userRepository } from "../users/users.repository.js";
import { signToken } from "./tokens.js";

// A hash to compare against when the email is unknown, so response time
// doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const profileSchema = { name: field.text({ max: 120, required: true }) };
const passwordSchema = { newPassword: field.password({ required: true }) };

export const authService = {
  async login(tenantId, { email, password } = {}) {
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      throw HttpError.badRequest("Email and password are required");
    }
    const user = userRepository.findByEmail(tenantId, email);
    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, "Invalid email or password");
    return { token: signToken(tenantId, user), user: publicUser(user) };
  },

  updateProfile(tenantId, userId, body) {
    const user = userRepository.update(tenantId, userId, parse(profileSchema, body));
    if (!user) throw HttpError.unauthorized("User no longer exists");
    return publicUser(user);
  },

  // Signs out the user's other sessions and returns a new token for this one.
  async changePassword(tenantId, userId, body = {}) {
    const { currentPassword } = body ?? {};
    if (typeof currentPassword !== "string" || !currentPassword) {
      throw HttpError.badRequest("Current password is required");
    }
    const { newPassword } = parse(passwordSchema, body);

    const current = userRepository.get(tenantId, userId);
    if (!current) throw HttpError.unauthorized("User no longer exists");
    if (!(await bcrypt.compare(currentPassword, current.passwordHash))) {
      throw HttpError.badRequest("Current password is incorrect");
    }
    const user = userRepository.setPassword(tenantId, userId, await bcrypt.hash(newPassword, 10));
    if (!user) throw HttpError.unauthorized("User no longer exists");
    return { token: signToken(tenantId, user) };
  }
};
