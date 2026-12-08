const express = require("express");
const cors = require("cors");
const path = require("path");
const { initDatabase, readDB, writeDB } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || "FB8ADMIN2026";

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Admin passcode middleware for protected management routes
function requireAdminAuth(req, res, next) {
  const providedPasscode = req.headers["x-admin-passcode"];
  if (!providedPasscode || providedPasscode !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: "Unauthorized: invalid admin passcode." });
  }
  next();
}

// Initialize database file on startup
initDatabase();

// =========================================
// Public Storefront API Routes
// =========================================

// 1. Get all products
app.get("/api/products", (req, res) => {
  const db = readDB();
  res.json(db.products);
});

// 2. Receive customer order
app.post("/api/orders", (req, res) => {
  const { customerPhone, items, totalAmount, paymentMethod } = req.body;
  if (!customerPhone || !items || items.length === 0) {
    return res.status(400).json({ error: "Customer phone and cart items are required." });
  }

  const db = readDB();
  const newOrder = {
    orderId: "FB8-" + Math.floor(100000 + Math.random() * 900000),
    customerPhone,
    items,
    totalAmount,
    paymentMethod: paymentMethod || "Mobile Money",
    status: "Pending Dispatch",
    createdAt: new Date().toISOString()
  };

  db.orders.push(newOrder);
  writeDB(db);
  res.status(201).json({ message: "Order placed successfully", order: newOrder });
});

// 3. Register a new Ugandan vendor
app.post("/api/vendors", (req, res) => {
  const { businessName, phone, category, location } = req.body;
  if (!businessName || !phone || !location) {
    return res.status(400).json({ error: "Business name, phone, and location are required." });
  }

  const db = readDB();
  const newVendor = {
    vendorId: "VND-" + Date.now(),
    businessName,
    phone,
    category,
    location,
    status: "Under Review",
    appliedAt: new Date().toISOString()
  };

  db.vendors.push(newVendor);
  writeDB(db);
  res.status(201).json({ message: "Vendor application received", vendor: newVendor });
});

// =========================================
// Protected Admin API Routes
// =========================================

// 4. Verify admin passcode
app.post("/api/admin/login", (req, res) => {
  const { passcode } = req.body;
  if (!passcode || passcode !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: "Invalid passcode." });
  }
  res.json({ authenticated: true, message: "Admin access granted." });
});

// 5. Get all admin data (products, orders, vendors)
app.get("/api/admin/data", requireAdminAuth, (req, res) => {
  const db = readDB();
  res.json(db);
});

// 6. Add a new product
app.post("/api/products", requireAdminAuth, (req, res) => {
  const { name, category, price, seller } = req.body;
  if (!name || !category || !price || !seller) {
    return res.status(400).json({ error: "All product fields are required." });
  }

  const db = readDB();
  const newProduct = {
    id: Date.now(),
    name,
    category,
    price: Number(price),
    seller
  };

  db.products.push(newProduct);
  writeDB(db);
  res.status(201).json({ message: "Product added successfully", product: newProduct });
});

// 7. Edit / update an existing product
app.put("/api/products/:id", requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  const { name, category, price, seller } = req.body;

  if (!name || !category || !price || !seller) {
    return res.status(400).json({ error: "All product fields are required." });
  }

  const db = readDB();
  const product = db.products.find((p) => p.id === id);

  if (!product) {
    return res.status(404).json({ error: "Product not found." });
  }

  product.name = name;
  product.category = category;
  product.price = Number(price);
  product.seller = seller;

  writeDB(db);
  res.json({ message: "Product updated successfully", product });
});

// 8. Delete a product
app.delete("/api/products/:id", requireAdminAuth, (req, res) => {
  const db = readDB();
  const id = Number(req.params.id);
  db.products = db.products.filter((p) => p.id !== id);
  writeDB(db);
  res.json({ message: "Product deleted" });
});

// 9. Update customer order status
app.patch("/api/orders/:orderId/status", requireAdminAuth, (req, res) => {
  const { orderId } = req.params;
  const { status } = req.body;
  const allowedStatuses = ["Pending Dispatch", "Out for Delivery", "Delivered", "Cancelled"];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid order status." });
  }

  const db = readDB();
  const order = db.orders.find((o) => o.orderId === orderId);

  if (!order) {
    return res.status(404).json({ error: "Order not found." });
  }

  order.status = status;
  writeDB(db);
  res.json({ message: "Order status updated", order });
});

// 10. Delete a customer order
app.delete("/api/orders/:orderId", requireAdminAuth, (req, res) => {
  const db = readDB();
  const { orderId } = req.params;
  const initialLength = db.orders.length;
  db.orders = db.orders.filter((o) => o.orderId !== orderId);

  if (db.orders.length === initialLength) {
    return res.status(404).json({ error: "Order not found." });
  }

  writeDB(db);
  res.json({ message: "Order deleted" });
});

// 11. Update vendor application status
app.patch("/api/vendors/:vendorId/status", requireAdminAuth, (req, res) => {
  const { vendorId } = req.params;
  const { status } = req.body;
  const allowedStatuses = ["Under Review", "Approved", "Rejected"];

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid vendor status." });
  }

  const db = readDB();
  const vendor = db.vendors.find((v) => v.vendorId === vendorId);

  if (!vendor) {
    return res.status(404).json({ error: "Vendor not found." });
  }

  vendor.status = status;
  writeDB(db);
  res.json({ message: "Vendor status updated", vendor });
});

// 12. Delete a vendor application
app.delete("/api/vendors/:vendorId", requireAdminAuth, (req, res) => {
  const db = readDB();
  const { vendorId } = req.params;
  const initialLength = db.vendors.length;
  db.vendors = db.vendors.filter((v) => v.vendorId !== vendorId);

  if (db.vendors.length === initialLength) {
    return res.status(404).json({ error: "Vendor not found." });
  }

  writeDB(db);
  res.json({ message: "Vendor application deleted" });
});

// Start Server
app.listen(PORT, () => {
  console.log(`FB8 MARKET UG server running at http://localhost:${PORT}`);
});
