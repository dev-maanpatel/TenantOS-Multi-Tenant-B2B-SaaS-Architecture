import express from "express";
import { resolveTenant } from "./middleware/resolveTenant.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());
app.use(resolveTenant);

app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "TenantOS API is running" });
});

app.get("/api/tenant", (req, res) => {
  if (!req.tenant) {
    return res.status(400).json({
      success: false,
      message: "No tenant subdomain detected"
    });
  }

  // Do not return connection strings to the browser.
  const { subdomain, tenantId, databaseName } = req.tenant;
  res.json({ success: true, tenant: { subdomain, tenantId, databaseName } });
});

app.listen(PORT, () => {
  console.log(`TenantOS backend listening on port ${PORT}`);
});
