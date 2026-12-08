
// =========================================
// 1. Default Product Catalog (Fallback)
// =========================================
const defaultProducts = [
  {
    id: 1,
    name: "Samsung Galaxy A15 (128GB)",
    category: "Electronics",
    price: 620000,
    seller: "Kampala Mobile Hub"
  },
  {
    id: 2,
    name: "Men's Classic Leather Loafers",
    category: "Fashion",
    price: 95000,
    seller: "Nakawa Style Store"
  },
  {
    id: 3,
    name: "Organic Bugisu Arabica Coffee (1kg)",
    category: "Groceries",
    price: 42000,
    seller: "Mbale Highland Roasters"
  },
  {
    id: 4,
    name: "Kitenge Ankara Maxi Dress",
    category: "Fashion",
    price: 85000,
    seller: "Kisementi Couture"
  },
  {
    id: 5,
    name: "Hisense 43\" Smart FHD TV",
    category: "Electronics",
    price: 980000,
    seller: "Mega Electronics UG"
  },
  {
    id: 6,
    name: "Heavy-Duty Electric Blender",
    category: "Home & Living",
    price: 115000,
    seller: "HomePlus Uganda"
  },
  {
    id: 7,
    name: "Raw Northern Shea Butter (500g)",
    category: "Beauty",
    price: 28000,
    seller: "Lira Naturals"
  },
  {
    id: 8,
    name: "Orthopedic Queen Mattress (6 Inch)",
    category: "Home & Living",
    price: 430000,
    seller: "Namanve Foam & Bed"
  }
];

const API_ENDPOINTS = {
  products: "/.netlify/functions/products",
  orders: "/.netlify/functions/orders",
  vendors: "/.netlify/functions/vendors"
};

// =========================================
// 2. Application State
// =========================================
let products = [...defaultProducts];
let cart = JSON.parse(localStorage.getItem("fb8_ug_cart")) || [];
let activeCategory = "All";
let searchQuery = "";
let sortOrder = "featured";

// Format numbers into Ugandan Shillings
function formatUGX(amount) {
  return "UGX " + Number(amount).toLocaleString("en-UG");
}

// Fetch live products from Supabase via Netlify function
async function loadProducts() {
  try {
    const res = await fetch(API_ENDPOINTS.products);
    if (!res.ok) throw new Error("Failed to fetch products");
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      products = data;
    }
  } catch (err) {
    console.warn("Using default products (backend unreachable):", err.message);
  }
  renderProducts();
}

// =========================================
// 3. Render Products (Filter, Search & Sort)
// =========================================
function renderProducts() {
  const productGrid = document.getElementById("product-grid");

  // Filter by category and search input
  let filteredProducts = products.filter((product) => {
    const matchesCategory = activeCategory === "All" || product.category === activeCategory;
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery) ||
      product.seller.toLowerCase().includes(searchQuery) ||
      product.category.toLowerCase().includes(searchQuery);

    return matchesCategory && matchesSearch;
  });

  // Sort results
  if (sortOrder === "low-high") {
    filteredProducts.sort((a, b) => a.price - b.price);
  } else if (sortOrder === "high-low") {
    filteredProducts.sort((a, b) => b.price - a.price);
  }

  // Handle empty results
  if (filteredProducts.length === 0) {
    productGrid.innerHTML = `<p>No products found matching your search or category filter.</p>`;
    return;
  }

  // Build product cards matching index.html & index.css
  productGrid.innerHTML = filteredProducts
    .map(
      (product) => `
      <article class="product-card">
        <div>
          <h3>${product.name}</h3>
          <p>Category: ${product.category} | Seller: ${product.seller}</p>
        </div>
        <div>
          <p>${formatUGX(product.price)}</p>
          <button type="button" onclick="addToCart(${product.id})">Add to Cart</button>
        </div>
      </article>
    `
    )
    .join("");
}

// =========================================
// 4. Shopping Cart Logic
// =========================================
function addToCart(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;

  const existingItem = cart.find((item) => item.id === productId);
  if (existingItem) {
    existingItem.qty += 1;
  } else {
    cart.push({ ...product, qty: 1 });
  }

  saveAndUpdateCart();
}

function changeQuantity(productId, delta) {
  const index = cart.findIndex((item) => item.id === productId);
  if (index === -1) return;

  cart[index].qty += delta;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }

  saveAndUpdateCart();
}

function getCartTotals() {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const deliveryFee = subtotal === 0 ? 0 : subtotal >= 150000 ? 0 : 5000;
  const grandTotal = subtotal + deliveryFee;
  return { subtotal, deliveryFee, grandTotal };
}

function saveAndUpdateCart() {
  localStorage.setItem("fb8_ug_cart", JSON.stringify(cart));

  const cartCountEl = document.getElementById("cart-count");
  const cartItemsEl = document.getElementById("cart-items");
  const subtotalEl = document.getElementById("cart-subtotal");
  const deliveryEl = document.getElementById("cart-delivery");
  const totalEl = document.getElementById("cart-total");

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const { subtotal, deliveryFee, grandTotal } = getCartTotals();

  cartCountEl.textContent = totalItems;
  subtotalEl.textContent = formatUGX(subtotal);
  deliveryEl.textContent = deliveryFee === 0 && subtotal > 0 ? "FREE (UGX 0)" : formatUGX(deliveryFee);
  totalEl.textContent = formatUGX(grandTotal);

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<p>Your cart is currently empty.</p>`;
    return;
  }

  cartItemsEl.innerHTML = cart
    .map(
      (item) => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:0.6rem 0; border-bottom:1px solid #e2e8f0;">
        <div>
          <strong>${item.name}</strong>
          <p style="font-size:0.85rem;">${formatUGX(item.price)} x ${item.qty}</p>
        </div>
        <div style="display:flex; gap:0.4rem; align-items:center;">
          <button type="button" onclick="changeQuantity(${item.id}, -1)" style="padding:0.2rem 0.6rem;">-</button>
          <span>${item.qty}</span>
          <button type="button" onclick="changeQuantity(${item.id}, 1)" style="padding:0.2rem 0.6rem;">+</button>
        </div>
      </div>
    `
    )
    .join("");
}

// =========================================
// 5. Event Listeners
// =========================================
document.addEventListener("DOMContentLoaded", () => {
  // Category filter buttons
  const categoryButtons = document.querySelectorAll("#category-filters button");
  categoryButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      categoryButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeCategory = btn.dataset.category;
      renderProducts();
    });
  });

  // Live search input & button
  const searchInput = document.getElementById("search-input");
  const searchBtn = document.getElementById("search-btn");

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    renderProducts();
  });

  searchBtn.addEventListener("click", () => {
    searchQuery = searchInput.value.toLowerCase().trim();
    renderProducts();
  });

  // Sort dropdown
  const sortSelect = document.getElementById("sort-select");
  sortSelect.addEventListener("change", (e) => {
    sortOrder = e.target.value;
    renderProducts();
  });

  // Scroll smoothly to cart when clicking header Cart button
  const openCartBtn = document.getElementById("open-cart-btn");
  openCartBtn.addEventListener("click", () => {
    document.getElementById("cart-drawer").scrollIntoView({ behavior: "smooth" });
  });

  // Checkout button handler -> POST /.netlify/functions/orders
  const checkoutBtn = document.getElementById("checkout-btn");
  checkoutBtn.addEventListener("click", async () => {
    if (cart.length === 0) {
      alert("Your cart is empty. Add items before checking out.");
      return;
    }

    const { grandTotal } = getCartTotals();
    const totalText = formatUGX(grandTotal);
    const customerPhone = prompt(
      `Total Payable: ${totalText}\nEnter your MTN MoMo or Airtel Money number (e.g., 0772000000) to confirm your order:`
    );

    if (!customerPhone || customerPhone.trim() === "") return;

    const paymentChoice = prompt(
      "Choose payment method:\n1 - Mobile Money (MTN MoMo / Airtel Money)\n2 - Cash on Delivery",
      "1"
    );
    const paymentMethod = paymentChoice === "2" ? "Cash on Delivery" : "Mobile Money";

    try {
      const res = await fetch(API_ENDPOINTS.orders, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerPhone: customerPhone.trim(),
          items: cart.map((item) => ({
            id: item.id,
            name: item.name,
            price: item.price,
            qty: item.qty
          })),
          totalAmount: totalText,
          paymentMethod
        })
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not place order. Please try again.");
        return;
      }

      alert(
        `Thank you for shopping at FB8 MARKET UG!\nOrder ID: ${data.order.orderId}\nConfirmed for ${customerPhone.trim()} (${paymentMethod}). Our Kampala dispatch team will contact you shortly.`
      );
      cart = [];
      saveAndUpdateCart();
    } catch (err) {
      console.error("Order submission error:", err);
      alert("Network error while placing order. Please try again.");
    }
  });

  // Vendor registration form handler -> POST /.netlify/functions/vendors
  const vendorForm = document.getElementById("vendor-form");
  vendorForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const payload = {
      businessName: document.getElementById("business-name").value.trim(),
      phone: document.getElementById("vendor-phone").value.trim(),
      category: document.getElementById("vendor-category").value,
      location: document.getElementById("shop-location").value.trim()
    };

    try {
      const res = await fetch(API_ENDPOINTS.vendors, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not submit application. Please check all fields.");
        return;
      }

      alert(
        `Application submitted for "${payload.businessName}"!\nReference ID: ${data.vendor.vendorId}\nOur FB8 MARKET UG onboarding team will contact you within 24 hours.`
      );
      vendorForm.reset();
    } catch (err) {
      console.error("Vendor registration error:", err);
      alert("Network error while submitting application. Please try again.");
    }
  });

  // Initialize page
  loadProducts();
  saveAndUpdateCart();
});