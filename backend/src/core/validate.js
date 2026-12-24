import { HttpError } from "./httpError.js";

// Small declarative validator. A schema maps field names to rules; parse()
// returns only the fields that were sent, already trimmed and checked.
//
//   const schema = { name: field.text({ max: 120, required: true }) };
//   const input = parse(schema, req.body);            // create: required enforced
//   const changes = parse(schema, req.body, { partial: true }); // update

const invalid = (message) => {
  throw HttpError.badRequest(message);
};

const rule = (check, { required = false, nullable = false } = {}) => ({ check, required, nullable });

export const field = {
  text: ({ max, required = false, nullable = false }) =>
    rule((value, name) => {
      if (typeof value !== "string") invalid(`${name} must be text`);
      const trimmed = value.trim();
      if (required && !trimmed) invalid(`${name} is required`);
      if (value.length > max) invalid(`${name} must be at most ${max} characters`);
      return trimmed;
    }, { required, nullable }),

  oneOf: (values, { required = false } = {}) =>
    rule((value, name) => {
      if (!values.includes(value)) invalid(`${name} must be one of: ${values.join(", ")}`);
      return value;
    }, { required }),

  email: ({ required = false } = {}) =>
    rule((value, name) => {
      if (typeof value !== "string" || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        invalid(`${name} must be a valid email address`);
      }
      return value.trim().toLowerCase();
    }, { required }),

  // bcrypt ignores everything after 72 bytes, so longer passwords are refused.
  password: ({ required = false } = {}) =>
    rule((value, name) => {
      if (typeof value !== "string" || value.length < 8 || Buffer.byteLength(value) > 72) {
        invalid(`${name} must be at least 8 characters and at most 72 bytes`);
      }
      return value;
    }, { required }),

  // Calendar date as YYYY-MM-DD.
  date: ({ nullable = false } = {}) =>
    rule((value, name) => {
      const ok = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
        new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
      if (!ok) invalid(`${name} must be a date (YYYY-MM-DD)`);
      return value;
    }, { nullable }),

  id: ({ nullable = false } = {}) =>
    rule((value, name) => {
      if (typeof value !== "string" || !value || value.length > 64) invalid(`${name} must be an id`);
      return value;
    }, { nullable })
};

export function parse(schema, input, { partial = false } = {}) {
  const source = input && typeof input === "object" ? input : {};
  const result = {};
  for (const [name, { check, required, nullable }] of Object.entries(schema)) {
    const value = source[name];
    if (value === undefined) {
      if (required && !partial) invalid(`${name} is required`);
      continue;
    }
    result[name] = value === null && nullable ? null : check(value, name);
  }
  if (partial && Object.keys(result).length === 0) {
    invalid(`Provide at least one of: ${Object.keys(schema).join(", ")}`);
  }
  return result;
}
