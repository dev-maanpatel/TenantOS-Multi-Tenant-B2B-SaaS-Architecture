// Import before any app code: env.js reads these once. Keeps tests off real data.
process.env.DATA_DIR = ":memory:";
delete process.env.NODE_ENV;
