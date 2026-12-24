import { ROLES } from "../../config/roles.js";
import { field } from "../../core/validate.js";

const roles = Object.keys(ROLES);

export const newUserSchema = {
  email: field.email({ required: true }),
  name: field.text({ max: 120, required: true }),
  role: field.oneOf(roles),
  password: field.password({ required: true })
};

export const roleSchema = { role: field.oneOf(roles, { required: true }) };
