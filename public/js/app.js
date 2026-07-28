// GAMING HUB MA - SPA Router, Views Renderer & State Management

class SPARouter {
  constructor() {
    this.routes = {};
    window.addEventListener('popstate', () => this.handleRoute());
  }

  addRoute(path, handler) {
    this.routes[path] = handler;
  }

  navigate(path, pushState = true) {
    if (pushState) {
      history.pushState(null, '', path);
    }
    this.handleRoute();
  }

  async handleRoute() {
    let path = window.location.pathname;
    const search = window.location.search;

    // Scroll to top on page change
    window.scrollTo(0, 0);

    // Update active navbar link
    document.querySelectorAll('.main-nav .nav-link').forEach(link => {
      const href = link.getAttribute('href');
      if (href === path || (href !== '/' && path.startsWith(href))) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // Check matching route
    if (this.routes[path]) {
      await this.routes[path](search);
      return;
    }

    // Dynamic routes (e.g. /product/12 or /product/logitech-g502)
    if (path.startsWith('/product/')) {
      const idOrSlug = path.replace('/product/', '');
      await renderProductDetailsView(idOrSlug);
      return;
    }

    // Default fallback to Home
    await renderHomeView();
  }
}

// Global App State
window.currentUser = null;
window.cart = [];
window.wishlist = [];

// Toast Notifications Helper
window.showToast = function(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-check-circle';
  if (type === 'error') icon = 'fa-exclamation-circle';
  if (type === 'warning') icon = 'fa-exclamation-triangle';

  toast.innerHTML = `<i class="fas ${icon}"></i> <span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4000);
};

// Global Account Click Handler
window.handleAccountClick = function() {
  if (window.currentUser) {
    if (window.currentUser.role === 'admin') {
      window.router.navigate('/admin');
    } else {
      window.router.navigate('/account');
    }
  } else {
    window.router.navigate('/login');
  }
};

window.toggleMobileMenu = function() {
  const drawer = document.getElementById('mobileDrawer');
  if (drawer) {
    drawer.style.display = drawer.style.display === 'none' ? 'block' : 'none';
  }
};

window.triggerSearch = function() {
  const input = document.getElementById('globalSearchInput');
  if (input && input.value.trim()) {
    window.router.navigate(`/shop?q=${encodeURIComponent(input.value.trim())}`);
  }
};

window.updateCartBadge = async function() {
  try {
    const cartItems = await window.api.getCart();
    window.cart = cartItems;
    const badge = document.getElementById('cartBadge');
    if (badge) {
      const count = cartItems.reduce((acc, i) => acc + i.quantity, 0);
      badge.textContent = count;
    }
  } catch (e) {
    console.error("Cart badge update error:", e);
  }
};

window.updateWishlistBadge = async function() {
  if (!window.currentUser) return;
  try {
    const items = await window.api.getWishlist();
    window.wishlist = items;
    const badge = document.getElementById('wishlistBadge');
    if (badge) badge.textContent = items.length;
  } catch (e) {
    console.error("Wishlist badge error:", e);
  }
};

// Initialize App
document.addEventListener('DOMContentLoaded', async () => {
  window.router = new SPARouter();

  // Define All 19 Routes
  window.router.addRoute('/', renderHomeView);
  window.router.addRoute('/shop', renderShopView);
  window.router.addRoute('/categories', renderCategoriesView);
  window.router.addRoute('/bestsellers', (s) => renderShopView('?sort=bestseller'));
  window.router.addRoute('/offers', (s) => renderShopView('?special_offer=true'));
  window.router.addRoute('/pc-builder', renderPCBuilderView);
  window.router.addRoute('/cart', renderCartView);
  window.router.addRoute('/checkout', renderCheckoutView);
  window.router.addRoute('/order-confirmation', renderOrderConfirmationView);
  window.router.addRoute('/track-order', renderTrackOrderView);
  window.router.addRoute('/about', renderAboutView);
  window.router.addRoute('/contact', renderContactView);
  window.router.addRoute('/login', renderLoginView);
  window.router.addRoute('/register', renderRegisterView);
  window.router.addRoute('/account', renderAccountView);
  window.router.addRoute('/wishlist', renderWishlistView);
  window.router.addRoute('/admin-login', renderAdminLoginView);
  window.router.addRoute('/admin', renderAdminDashboardView);

  // Authenticate Current User Session
  const authRes = await window.api.getMe();
  window.currentUser = authRes.user;

  // Initialize PC Builder engine data
  await window.pcBuilder.init();

  // Initial Badges Sync & i18n
  await window.updateCartBadge();
  await window.updateWishlistBadge();
  window.i18n.updateDOM();

  // Trigger initial route
  window.router.handleRoute();
});

// Helper Product Card Renderer
function createProductCardHTML(p) {
  const discountHTML = p.discount ? `<span class="discount-badge">-${p.discount}%</span>` : '';
  const inWishlist = window.wishlist.some(w => w.id === p.id);

  return `
    <div class="product-card">
      ${discountHTML}
      <span class="stock-badge ${p.stock > 0 ? 'in-stock' : 'out-of-stock'}">
        ${p.stock > 0 ? 'In Stock' : 'Out of Stock'}
      </span>

      <div class="product-image-wrap" onclick="window.router.navigate('/product/${p.slug}')">
        <img src="${p.primary_image || p.image_url}" alt="${p.name}" loading="lazy">
      </div>

      <div class="product-brand">${p.brand_name || 'GAMING HUB'}</div>
      <div class="product-title" onclick="window.router.navigate('/product/${p.slug}')">${p.name}</div>

      <div class="rating-stars">
        <i class="fas fa-star"></i><i class="fas fa-star"></i><i class="fas fa-star"></i><i class="fas fa-star"></i><i class="fas fa-star"></i>
        <small style="color:var(--text-muted); margin-left:4px;">(${p.review_count || 5})</small>
      </div>

      <div class="product-price-row">
        <span class="current-price">${p.price.toLocaleString()} MAD</span>
        ${p.old_price ? `<span class="old-price">${p.old_price.toLocaleString()} MAD</span>` : ''}
      </div>

      <div class="product-actions">
        <button class="btn btn-primary btn-sm" onclick="window.quickAddToCart(${p.id})">
          <i class="fas fa-shopping-cart"></i> Cart
        </button>
        <button class="btn btn-secondary btn-sm" onclick="window.toggleWishlistProduct(${p.id})">
          <i class="fas fa-heart" style="${inWishlist ? 'color:#ff0055;' : ''}"></i>
        </button>
      </div>
    </div>
  `;
}

window.quickAddToCart = async function(productId) {
  try {
    await window.api.addToCart(productId, 1);
    window.showToast("Product added to cart!", "success");
    window.updateCartBadge();
  } catch (err) {
    window.showToast(err.message || "Could not add to cart", "error");
  }
};

window.toggleWishlistProduct = async function(productId) {
  if (!window.currentUser) {
    window.showToast("Please login to save products to your wishlist.", "info");
    window.router.navigate('/login');
    return;
  }
  try {
    const res = await window.api.toggleWishlist(productId);
    window.showToast(res.in_wishlist ? "Added to wishlist ❤️" : "Removed from wishlist", "info");
    window.updateWishlistBadge();
  } catch (err) {
    window.showToast(err.message || "Wishlist error", "error");
  }
};


// ==========================================
// VIEW 1: HOME PAGE
// ==========================================
async function renderHomeView() {
  const container = document.getElementById('app');
  container.innerHTML = `<div class="loading-spinner"><i class="fas fa-circle-notch fa-spin"></i> Loading GAMING HUB MA...</div>`;

  try {
    const banners = await window.api.getBanners();
    const categories = await window.api.getCategories();
    const featured = await window.api.getProducts({ featured: 'true' });
    const bestsellers = await window.api.getProducts({ bestseller: 'true' });
    const newArrivals = await window.api.getProducts({ new_arrival: 'true' });

    const heroBanner = banners.find(b => b.banner_type === 'hero') || {
      title: 'LEVEL UP YOUR GAME',
      subtitle: 'Premium Gaming Gear & PC Components for Moroccan Gamers',
      image_url: '/assets/hero_bg.jpg'
    };

    container.innerHTML = `
      <!-- Hero Section -->
      <section class="hero-section" style="background-image: url('${heroBanner.image_url}');">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <span class="hero-tag">🔥 OFFICIAL MOROCCAN GAMING STORE</span>
          <h1 class="hero-title">${heroBanner.title}</h1>
          <p class="hero-subtitle">${heroBanner.subtitle}</p>
          <div class="hero-buttons">
            <button class="btn btn-primary" onclick="window.router.navigate('/shop')"><i class="fas fa-shopping-bag"></i> Shop Now</button>
            <button class="btn btn-purple" onclick="window.router.navigate('/pc-builder')"><i class="fas fa-microchip"></i> Build Your PC</button>
          </div>
        </div>
      </section>

      <!-- Category Strip -->
      <section>
        <div class="section-header">
          <h2 class="section-title">Explore Gaming Categories</h2>
          <a href="/categories" class="btn btn-secondary btn-sm" onclick="event.preventDefault(); window.router.navigate('/categories')">View All</a>
        </div>
        <div class="category-strip">
          ${categories.slice(0, 8).map(c => `
            <div class="category-card" onclick="window.router.navigate('/shop?category=${c.slug}')">
              <img src="${c.image}" alt="${c.name}">
              <h4>${c.name}</h4>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Featured Products -->
      <section style="margin-bottom: 48px;">
        <div class="section-header">
          <h2 class="section-title">Featured Gaming Gear</h2>
          <a href="/shop" class="btn btn-secondary btn-sm" onclick="event.preventDefault(); window.router.navigate('/shop')">View All</a>
        </div>
        <div class="products-grid">
          ${featured.map(createProductCardHTML).join('')}
        </div>
      </section>

      <!-- Best Sellers -->
      <section style="margin-bottom: 48px;">
        <div class="section-header">
          <h2 class="section-title">Best Sellers in Morocco</h2>
        </div>
        <div class="products-grid">
          ${bestsellers.map(createProductCardHTML).join('')}
        </div>
      </section>

      <!-- PC Builder Banner -->
      <section style="background: linear-gradient(135deg, rgba(121, 40, 202, 0.2), rgba(0, 243, 255, 0.15)); border:1px solid var(--primary-cyan); border-radius:var(--radius-lg); padding:40px; text-align:center; margin-bottom:48px;">
        <h2 style="font-family:var(--font-heading); font-size:2rem; margin-bottom:12px; color:#fff;">⚡ CUSTOM PC BUILDER ENGINE</h2>
        <p style="color:var(--text-muted); max-width:700px; margin:0 auto 24px;">Configure your dream rig with real-time socket, RAM, GPU clearance, and PSU wattage compatibility checks.</p>
        <button class="btn btn-primary" onclick="window.router.navigate('/pc-builder')"><i class="fas fa-tools"></i> Launch PC Builder</button>
      </section>
    `;
    window.i18n.updateDOM();
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Error loading homepage content.</div>`;
  }
}


// ==========================================
// VIEW 2: SHOP CATALOG PAGE
// ==========================================
async function renderShopView(searchQueryStr = '') {
  const container = document.getElementById('app');
  container.innerHTML = `<div class="loading-spinner"><i class="fas fa-circle-notch fa-spin"></i> Loading Catalog...</div>`;

  const urlParams = new URLSearchParams(searchQueryStr || window.location.search);
  const currentCategory = urlParams.get('category') || '';
  const currentSearch = urlParams.get('q') || '';
  const currentSort = urlParams.get('sort') || 'featured';

  try {
    const products = await window.api.getProducts({
      category: currentCategory,
      q: currentSearch,
      sort: currentSort
    });
    const categories = await window.api.getCategories();
    const brands = await window.api.getBrands();

    container.innerHTML = `
      <div style="display:grid; grid-template-columns: 260px 1fr; gap:32px;">
        <!-- Filters Sidebar -->
        <aside style="background:var(--bg-card); border:1px solid var(--border-muted); border-radius:var(--radius-md); padding:20px; height:fit-content;">
          <h3 style="font-family:var(--font-heading); margin-bottom:20px; color:#fff;" data-i18n="filter_by">Filter Products</h3>

          <div class="form-group">
            <label data-i18n="category">Category</label>
            <select id="filterCategory" onchange="window.applyCatalogFilters()">
              <option value="">All Categories</option>
              ${categories.map(c => `<option value="${c.slug}" ${currentCategory === c.slug ? 'selected' : ''}>${c.name}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label data-i18n="sort_by">Sort By</label>
            <select id="filterSort" onchange="window.applyCatalogFilters()">
              <option value="featured" ${currentSort === 'featured' ? 'selected' : ''}>Featured</option>
              <option value="newest" ${currentSort === 'newest' ? 'selected' : ''}>Newest</option>
              <option value="price_low" ${currentSort === 'price_low' ? 'selected' : ''}>Price: Low to High</option>
              <option value="price_high" ${currentSort === 'price_high' ? 'selected' : ''}>Price: High to Low</option>
            </select>
          </div>
        </aside>

        <!-- Catalog Products Area -->
        <div>
          <div class="section-header">
            <h2 class="section-title">Shop Gaming Gear</h2>
            <span style="color:var(--text-muted);">${products.length} products found</span>
          </div>

          ${products.length ? `
            <div class="products-grid">
              ${products.map(createProductCardHTML).join('')}
            </div>
          ` : `
            <div style="text-align:center; padding:60px; background:var(--bg-card); border-radius:var(--radius-md);">
              <i class="fas fa-search fa-3x" style="color:var(--text-dim); margin-bottom:16px;"></i>
              <h3>No products found matching your search filter.</h3>
            </div>
          `}
        </div>
      </div>
    `;

    window.applyCatalogFilters = function() {
      const cat = document.getElementById('filterCategory').value;
      const sort = document.getElementById('filterSort').value;
      window.router.navigate(`/shop?category=${cat}&sort=${sort}`);
    };

  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Error loading shop catalog.</div>`;
  }
}


// ==========================================
// VIEW 3: PRODUCT DETAILS PAGE
// ==========================================
async function renderProductDetailsView(idOrSlug) {
  const container = document.getElementById('app');
  container.innerHTML = `<div class="loading-spinner"><i class="fas fa-circle-notch fa-spin"></i> Loading Details...</div>`;

  try {
    const p = await window.api.getProductDetail(idOrSlug);

    container.innerHTML = `
      <div class="product-detail-layout">
        <div class="product-gallery-main">
          <img src="${p.images[0]?.image_url || p.primary_image || p.image_url}" alt="${p.name}">
        </div>

        <div>
          <span style="color:var(--primary-cyan); font-weight:700; text-transform:uppercase;">${p.brand_name}</span>
          <h1 style="font-family:var(--font-heading); font-size:1.8rem; color:#fff; margin:8px 0 16px;">${p.name}</h1>
          <p style="color:var(--text-muted); font-size:0.85rem; margin-bottom:16px;">SKU: <code>${p.sku}</code> | Category: <strong>${p.category_name}</strong></p>

          <div class="product-price-row" style="margin-bottom:24px;">
            <span class="current-price" style="font-size:2rem;">${p.price.toLocaleString()} MAD</span>
            ${p.old_price ? `<span class="old-price" style="font-size:1.2rem;">${p.old_price.toLocaleString()} MAD</span>` : ''}
          </div>

          <p style="color:var(--text-muted); margin-bottom:24px;">${p.description}</p>

          <div style="display:flex; gap:16px; margin-bottom:32px;">
            <button class="btn btn-primary" style="flex:1;" onclick="window.quickAddToCart(${p.id})">
              <i class="fas fa-shopping-cart"></i> Add to Cart
            </button>
            <button class="btn btn-secondary" onclick="window.toggleWishlistProduct(${p.id})">
              <i class="fas fa-heart"></i> Wishlist
            </button>
          </div>

          <!-- Specifications Table -->
          <h3 style="font-family:var(--font-heading); margin-bottom:12px; color:#fff;">Technical Specifications</h3>
          <table class="admin-table" style="background:rgba(0,0,0,0.3); border-radius:var(--radius-md);">
            <tbody>
              ${p.specs.map(s => `
                <tr>
                  <td style="color:var(--text-muted); width:40%;"><strong>${s.spec_key}</strong></td>
                  <td>${s.spec_value}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">Product details failed to load.</div>`;
  }
}


// ==========================================
// VIEW 4: CATEGORIES PAGE
// ==========================================
async function renderCategoriesView() {
  const container = document.getElementById('app');
  const categories = await window.api.getCategories();

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">All Gaming Categories</h2>
    </div>
    <div class="products-grid">
      ${categories.map(c => `
        <div class="product-card" onclick="window.router.navigate('/shop?category=${c.slug}')">
          <div class="product-image-wrap">
            <img src="${c.image}" alt="${c.name}">
          </div>
          <h3 class="product-title" style="text-align:center;">${c.name}</h3>
          <p style="color:var(--primary-cyan); text-align:center; font-size:0.85rem; margin-top:8px;">${c.product_count} Products</p>
        </div>
      `).join('')}
    </div>
  `;
}


// ==========================================
// VIEW 7: PC BUILDER PAGE
// ==========================================
async function renderPCBuilderView() {
  const container = document.getElementById('app');
  const engine = window.pcBuilder;

  container.innerHTML = `
    <div class="pc-builder-container">
      <div class="pc-builder-header">
        <div>
          <h2 style="font-family:var(--font-heading); color:#fff;"><i class="fas fa-microchip" style="color:var(--primary-cyan);"></i> PC Builder Engine</h2>
          <p style="color:var(--text-muted);">Build your custom gaming rig with automated hardware compatibility verification.</p>
        </div>
        <div style="display:flex; gap:12px;">
          <button class="btn btn-secondary btn-sm" onclick="window.pcBuilder.resetBuild()"><i class="fas fa-undo"></i> Reset</button>
          <button class="btn btn-purple btn-sm" onclick="window.pcBuilder.saveBuildToAccount()"><i class="fas fa-save"></i> Save Build</button>
          <button class="btn btn-primary btn-sm" onclick="window.pcBuilder.addBuildToCart()"><i class="fas fa-shopping-cart"></i> Add Rig to Cart</button>
        </div>
      </div>

      <!-- Compatibility Status Banner -->
      <div class="compatibility-gauge ${engine.compatibility.status}">
        <div style="font-size:1.8rem; color:${engine.compatibility.is_compatible ? 'var(--accent-neon-green)' : '#ff0055'};">
          <i class="fas ${engine.compatibility.is_compatible ? 'fa-check-circle' : 'fa-exclamation-triangle'}"></i>
        </div>
        <div style="flex:1;">
          <h4 style="font-family:var(--font-heading); color:#fff;">Status: ${engine.compatibility.status}</h4>
          ${engine.compatibility.errors.map(e => `<p style="color:#ff0055; font-size:0.85rem;">❌ ${e}</p>`).join('')}
          ${engine.compatibility.warnings.map(w => `<p style="color:#ffc107; font-size:0.85rem;">⚠️ ${w}</p>`).join('')}
          ${engine.compatibility.is_compatible && !engine.compatibility.warnings.length ? `<p style="color:var(--accent-neon-green); font-size:0.85rem;">All selected components are 100% physically & electrically compatible.</p>` : ''}
        </div>
        <div style="text-align:right;">
          <span style="font-size:0.8rem; color:var(--text-muted);">Estimated Power</span>
          <h3 style="font-family:var(--font-heading); color:var(--primary-cyan);">${engine.compatibility.estimated_wattage} Watts</h3>
          <span style="font-size:1.2rem; font-weight:800; color:#fff;">Total: ${engine.getTotalPrice().toLocaleString()} MAD</span>
        </div>
      </div>

      <!-- Component Slots Selector Grid -->
      <div class="slots-list">
        ${engine.slots.map(slot => {
          const comp = engine.selectedComponents[slot.key];
          return `
            <div class="slot-row">
              <div class="slot-info">
                <div class="slot-icon"><i class="fas ${slot.icon}"></i></div>
                <div>
                  <h4 style="color:#fff; font-family:var(--font-heading);">${slot.name}</h4>
                  ${comp ? `<p style="color:var(--primary-cyan); font-weight:600;">${comp.name} (${comp.price} MAD)</p>` : `<p style="color:var(--text-dim); font-size:0.85rem;">No component selected</p>`}
                </div>
              </div>
              <div>
                ${comp ? `
                  <button class="btn btn-secondary btn-sm" onclick="window.pcBuilder.selectComponent('${slot.key}', null)"><i class="fas fa-times"></i> Remove</button>
                ` : `
                  <button class="btn btn-primary btn-sm" onclick="window.openComponentModal('${slot.key}')"><i class="fas fa-plus"></i> Select</button>
                `}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  window.openComponentModal = function(slotKey) {
    const list = engine.allComponents.filter(c => c.component_type === slotKey || c.category_name.includes(slotKey));
    
    const modalHTML = `
      <div class="modal-overlay" id="compModal">
        <div class="modal-card">
          <div class="modal-header">
            <h3>Select ${slotKey}</h3>
            <button class="modal-close" onclick="document.getElementById('compModal').remove()">&times;</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${list.map(c => `
              <div style="display:flex; align-items:center; justify-content:space-between; background:rgba(255,255,255,0.05); padding:12px; border-radius:8px;">
                <div style="display:flex; align-items:center; gap:12px;">
                  <img src="${c.primary_image}" style="width:40px; height:40px; object-fit:contain;">
                  <div>
                    <strong>${c.name}</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${c.brand_name} | Socket: ${c.socket || 'N/A'} | TDP: ${c.tdp_wattage || 'N/A'}W</div>
                  </div>
                </div>
                <div>
                  <strong style="color:var(--primary-cyan); margin-right:12px;">${c.price} MAD</strong>
                  <button class="btn btn-primary btn-sm" onclick="window.pcBuilder.selectComponent('${slotKey}', ${JSON.stringify(c).replace(/"/g, '&quot;')}); document.getElementById('compModal').remove();">Choose</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  };
}


// ==========================================
// VIEW 8: SHOPPING CART PAGE
// ==========================================
async function renderCartView() {
  const container = document.getElementById('app');
  const cartItems = await window.api.getCart();

  const subtotal = cartItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Your Shopping Cart</h2>
    </div>

    ${cartItems.length ? `
      <div class="checkout-grid">
        <div class="admin-card">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Price</th>
                <th>Quantity</th>
                <th>Total</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${cartItems.map(item => `
                <tr>
                  <td>
                    <div style="display:flex; align-items:center; gap:12px;">
                      <img src="${item.primary_image || item.image_url}" class="admin-thumb">
                      <div>
                        <strong>${item.name}</strong>
                        ${item.pc_build_json ? '<br><span class="badge badge-purple">Bundled Custom PC Rig</span>' : ''}
                      </div>
                    </div>
                  </td>
                  <td>${item.price.toLocaleString()} MAD</td>
                  <td>
                    <input type="number" min="1" value="${item.quantity}" style="width:60px;" onchange="window.api.updateCartItem(${item.cart_id}, this.value).then(() => renderCartView())">
                  </td>
                  <td><strong>${(item.price * item.quantity).toLocaleString()} MAD</strong></td>
                  <td>
                    <button class="btn-sm btn-delete" onclick="window.api.removeCartItem(${item.cart_id}).then(() => renderCartView())"><i class="fas fa-trash"></i></button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="admin-card" style="height:fit-content;">
          <h3 style="font-family:var(--font-heading); color:#fff; margin-bottom:20px;">Order Summary</h3>
          <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
            <span>Subtotal</span>
            <span>${subtotal.toLocaleString()} MAD</span>
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom:12px;">
            <span>Delivery (Morocco)</span>
            <span style="color:var(--accent-neon-green);">FREE</span>
          </div>
          <hr style="border-color:var(--border-muted); margin:16px 0;">
          <div style="display:flex; justify-content:space-between; font-size:1.2rem; font-weight:800; color:var(--primary-cyan); margin-bottom:24px;">
            <span>Total</span>
            <span>${subtotal.toLocaleString()} MAD</span>
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="window.router.navigate('/checkout')"><i class="fas fa-credit-card"></i> Proceed to Checkout</button>
        </div>
      </div>
    ` : `
      <div style="text-align:center; padding:80px; background:var(--bg-card); border-radius:var(--radius-md);">
        <i class="fas fa-shopping-cart fa-3x" style="color:var(--text-dim); margin-bottom:16px;"></i>
        <h3>Your shopping cart is empty.</h3>
        <button class="btn btn-primary" style="margin-top:20px;" onclick="window.router.navigate('/shop')">Browse Gaming Products</button>
      </div>
    `}
  `;
}


// ==========================================
// VIEW 9: CHECKOUT PAGE
// ==========================================
async function renderCheckoutView() {
  const container = document.getElementById('app');
  const cartItems = await window.api.getCart();

  if (!cartItems.length) {
    window.router.navigate('/cart');
    return;
  }

  const subtotal = cartItems.reduce((acc, i) => acc + (i.price * i.quantity), 0);
  const user = window.currentUser || {};

  const moroccanCities = ["Casablanca", "Rabat", "Marrakech", "Tangier", "Agadir", "Fes", "Meknes", "Oujda", "Tetouan", "Kenitra", "El Jadida", "Nador", "Safi", "Mohammedia"];

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Cash on Delivery Checkout</h2>
    </div>

    <div class="checkout-grid">
      <div class="admin-card">
        <h3 style="font-family:var(--font-heading); color:#fff; margin-bottom:20px;">Shipping & Contact Information</h3>
        <form id="checkoutForm" onsubmit="window.handleCheckoutSubmit(event)">
          <div class="form-group">
            <label>Full Name *</label>
            <input type="text" id="c_name" value="${user.full_name || ''}" required placeholder="e.g. Youssef El Amrani">
          </div>

          <div class="form-group">
            <label>Phone Number (Moroccan) *</label>
            <input type="tel" id="c_phone" value="${user.phone || ''}" required placeholder="+212 600-000000">
          </div>

          <div class="form-group">
            <label>Email Address *</label>
            <input type="email" id="c_email" value="${user.email || ''}" required placeholder="your.email@gmail.com">
          </div>

          <div class="form-group">
            <label>City *</label>
            <select id="c_city" required>
              ${moroccanCities.map(city => `<option value="${city}" ${user.city === city ? 'selected' : ''}>${city}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label>Delivery Address *</label>
            <textarea id="c_address" rows="3" required placeholder="Street address, building, apartment number">${user.address || ''}</textarea>
          </div>

          <div class="form-group">
            <label>Order Notes (Optional)</label>
            <textarea id="c_notes" rows="2" placeholder="Special delivery instructions..."></textarea>
          </div>

          <button type="submit" class="btn btn-primary" style="width:100%; margin-top:16px;">
            <i class="fas fa-check-circle"></i> CONFIRM ORDER (CASH ON DELIVERY)
          </button>
        </form>
      </div>

      <div class="admin-card" style="height:fit-content;">
        <h3 style="font-family:var(--font-heading); color:#fff; margin-bottom:20px;">Order Items</h3>
        ${cartItems.map(i => `
          <div style="display:flex; justify-content:space-between; margin-bottom:12px; font-size:0.85rem;">
            <span>${i.quantity}x ${i.name}</span>
            <strong>${(i.price * i.quantity).toLocaleString()} MAD</strong>
          </div>
        `).join('')}
        <hr style="border-color:var(--border-muted); margin:16px 0;">
        <div style="display:flex; justify-content:space-between; font-size:1.2rem; font-weight:800; color:var(--primary-cyan);">
          <span>Total to Pay on Delivery</span>
          <span>${subtotal.toLocaleString()} MAD</span>
        </div>
      </div>
    </div>
  `;

  window.handleCheckoutSubmit = async function(e) {
    e.preventDefault();
    const data = {
      customer_name: document.getElementById('c_name').value,
      phone: document.getElementById('c_phone').value,
      email: document.getElementById('c_email').value,
      city: document.getElementById('c_city').value,
      address: document.getElementById('c_address').value,
      notes: document.getElementById('c_notes').value,
      items: cartItems
    };

    try {
      const res = await window.api.checkout(data);
      window.updateCartBadge();
      window.router.navigate(`/order-confirmation?order_num=${res.order_number}`);
    } catch (err) {
      window.showToast(err.message || "Checkout failed", "error");
    }
  };
}


// ==========================================
// VIEW 10: ORDER CONFIRMATION PAGE
// ==========================================
async function renderOrderConfirmationView() {
  const container = document.getElementById('app');
  const params = new URLSearchParams(window.location.search);
  const orderNum = params.get('order_num');

  container.innerHTML = `
    <div style="text-align:center; padding:60px 20px; background:var(--bg-card); border:1px solid var(--primary-cyan); border-radius:var(--radius-lg); max-width:700px; margin:40px auto;">
      <i class="fas fa-check-circle fa-4x" style="color:var(--accent-neon-green); margin-bottom:20px;"></i>
      <h1 style="font-family:var(--font-heading); color:#fff;">ORDER CONFIRMED!</h1>
      <p style="color:var(--text-muted); font-size:1.1rem; margin:12px 0 24px;">Thank you for shopping with GAMING HUB MA. Your order has been registered.</p>

      <div style="background:rgba(0,0,0,0.5); padding:20px; border-radius:var(--radius-md); text-align:left; margin-bottom:32px;">
        <p style="color:#fff;">Order Number: <strong style="color:var(--primary-cyan);">${orderNum}</strong></p>
        <p style="color:#fff;">Payment Method: <strong>Cash on Delivery (COD)</strong></p>
        <p style="color:#fff;">Estimated Delivery: <strong>24 - 48 Hours</strong></p>
      </div>

      <button class="btn btn-primary" onclick="window.router.navigate('/track-order?order_num=${orderNum}')"><i class="fas fa-truck"></i> Track Order Status</button>
    </div>
  `;
}


// ==========================================
// VIEW 11: ORDER TRACKING PAGE
// ==========================================
async function renderTrackOrderView() {
  const container = document.getElementById('app');
  const params = new URLSearchParams(window.location.search);
  const initialOrderNum = params.get('order_num') || '';

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">Order Status Tracking</h2>
    </div>

    <div class="admin-card" style="max-width:700px; margin:0 auto 32px;">
      <form id="trackForm" onsubmit="window.handleOrderTrackSubmit(event)">
        <div class="form-group">
          <label>Order Number *</label>
          <input type="text" id="t_num" value="${initialOrderNum}" required placeholder="e.g. GH-MA-123456">
        </div>
        <div class="form-group">
          <label>Phone Number *</label>
          <input type="tel" id="t_phone" required placeholder="Enter phone number used at checkout">
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;"><i class="fas fa-search"></i> Track Order</button>
      </form>
    </div>

    <div id="trackResult"></div>
  `;

  window.handleOrderTrackSubmit = async function(e) {
    e.preventDefault();
    const num = document.getElementById('t_num').value;
    const phone = document.getElementById('t_phone').value;
    const resBox = document.getElementById('trackResult');

    resBox.innerHTML = `<div class="loading-spinner"><i class="fas fa-circle-notch fa-spin"></i> Locating Order...</div>`;

    try {
      const order = await window.api.trackOrder(num, phone);

      const statuses = ['Pending', 'Confirmed', 'Preparing', 'Shipped', 'Out for Delivery', 'Delivered'];
      const currentIndex = statuses.indexOf(order.order_status);

      resBox.innerHTML = `
        <div class="admin-card">
          <h3>Order #${order.order_number} - Status: <span class="badge badge-cyan">${order.order_status}</span></h3>
          <p style="color:var(--text-muted); margin-bottom:24px;">Customer: ${order.customer_name} | ${order.city}</p>

          <div class="tracking-timeline">
            ${statuses.map((st, idx) => `
              <div class="tracking-step">
                <div class="step-icon ${idx <= currentIndex ? 'active' : ''}">
                  <i class="fas fa-check"></i>
                </div>
                <span style="font-size:0.75rem; font-family:var(--font-heading); color:${idx <= currentIndex ? 'var(--primary-cyan)' : 'var(--text-dim)'};">${st}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } catch (err) {
      resBox.innerHTML = `<div class="alert alert-error">${err.message || 'Order not found.'}</div>`;
    }
  };
}


// ==========================================
// VIEW 14 & 15: AUTH (LOGIN & REGISTER)
// ==========================================
async function renderLoginView() {
  const container = document.getElementById('app');
  container.innerHTML = `
    <div class="admin-card" style="max-width:440px; margin:40px auto;">
      <h2 style="font-family:var(--font-heading); text-align:center; color:#fff; margin-bottom:24px;">Customer Login</h2>
      <form onsubmit="window.handleCustomerLogin(event)">
        <div class="form-group">
          <label>Email Address</label>
          <input type="email" id="l_email" required>
        </div>
        <div class="form-group">
          <label>Password</label>
          <input type="password" id="l_pass" required>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%; margin-top:16px;">Login</button>
      </form>
      <p style="text-align:center; margin-top:20px; font-size:0.85rem; color:var(--text-muted);">
        Don't have an account? <a href="/register" style="color:var(--primary-cyan);" onclick="event.preventDefault(); window.router.navigate('/register')">Register here</a>
      </p>
    </div>
  `;

  window.handleCustomerLogin = async function(e) {
    e.preventDefault();
    try {
      const res = await window.api.login(document.getElementById('l_email').value, document.getElementById('l_pass').value);
      window.currentUser = res.user;
      window.showToast("Welcome back!", "success");
      window.router.navigate('/account');
    } catch (err) {
      window.showToast(err.message || "Login failed", "error");
    }
  };
}

async function renderRegisterView() {
  const container = document.getElementById('app');
  container.innerHTML = `
    <div class="admin-card" style="max-width:500px; margin:40px auto;">
      <h2 style="font-family:var(--font-heading); text-align:center; color:#fff; margin-bottom:24px;">Register Account</h2>
      <form onsubmit="window.handleCustomerRegister(event)">
        <div class="form-group">
          <label>Full Name *</label>
          <input type="text" id="r_name" required>
        </div>
        <div class="form-group">
          <label>Email Address *</label>
          <input type="email" id="r_email" required>
        </div>
        <div class="form-group">
          <label>Password *</label>
          <input type="password" id="r_pass" required>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%; margin-top:16px;">Create Account</button>
      </form>
    </div>
  `;

  window.handleCustomerRegister = async function(e) {
    e.preventDefault();
    try {
      const res = await window.api.register({
        full_name: document.getElementById('r_name').value,
        email: document.getElementById('r_email').value,
        password: document.getElementById('r_pass').value
      });
      window.currentUser = res.user;
      window.showToast("Account created successfully!", "success");
      window.router.navigate('/account');
    } catch (err) {
      window.showToast(err.message || "Registration failed", "error");
    }
  };
}


// ==========================================
// VIEW 16 & 17: ACCOUNT & WISHLIST
// ==========================================
async function renderAccountView() {
  const container = document.getElementById('app');
  if (!window.currentUser) {
    window.router.navigate('/login');
    return;
  }

  const orders = await window.api.getUserOrders();
  const savedBuilds = await window.api.getSavedBuilds();

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">My Account</h2>
      <button class="btn btn-secondary btn-sm" onclick="window.api.setToken(null); window.currentUser=null; window.router.navigate('/')">Logout</button>
    </div>

    <div class="checkout-grid">
      <div class="admin-card">
        <h3><i class="fas fa-shopping-bag"></i> Order History</h3>
        ${orders.length ? `
          <table class="admin-table">
            <thead>
              <tr><th>Order #</th><th>Total</th><th>Status</th><th>Date</th></tr>
            </thead>
            <tbody>
              ${orders.map(o => `
                <tr>
                  <td><strong>${o.order_number}</strong></td>
                  <td>${o.total.toLocaleString()} MAD</td>
                  <td><span class="badge badge-cyan">${o.order_status}</span></td>
                  <td>${new Date(o.created_at).toLocaleDateString()}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : '<p style="color:var(--text-muted);">No past orders found.</p>'}
      </div>

      <div class="admin-card">
        <h3><i class="fas fa-microchip"></i> Saved PC Builds</h3>
        ${savedBuilds.length ? `
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${savedBuilds.map(b => `
              <div style="background:rgba(255,255,255,0.05); padding:12px; border-radius:8px;">
                <strong>${b.build_name}</strong>
                <div style="color:var(--primary-cyan);">${b.total_price.toLocaleString()} MAD</div>
              </div>
            `).join('')}
          </div>
        ` : '<p style="color:var(--text-muted);">No saved builds yet.</p>'}
      </div>
    </div>
  `;
}

async function renderWishlistView() {
  const container = document.getElementById('app');
  if (!window.currentUser) {
    window.router.navigate('/login');
    return;
  }
  const items = await window.api.getWishlist();

  container.innerHTML = `
    <div class="section-header">
      <h2 class="section-title">My Wishlist</h2>
    </div>
    ${items.length ? `
      <div class="products-grid">
        ${items.map(createProductCardHTML).join('')}
      </div>
    ` : `
      <div style="text-align:center; padding:60px;">
        <i class="fas fa-heart fa-3x" style="color:var(--text-dim);"></i>
        <h3>Your wishlist is empty.</h3>
      </div>
    `}
  `;
}


// ==========================================
// VIEW 18 & 19: OWNER ADMIN LOGIN & DASHBOARD
// ==========================================
async function renderAdminLoginView() {
  const container = document.getElementById('app');
  container.innerHTML = `
    <div class="admin-card" style="max-width:420px; margin:60px auto; border-color:var(--primary-cyan);">
      <h2 style="font-family:var(--font-heading); text-align:center; color:var(--primary-cyan); margin-bottom:8px;">OWNER ADMIN LOGIN</h2>
      <p style="text-align:center; color:var(--text-muted); font-size:0.85rem; margin-bottom:24px;">GAMING HUB MA Private Management Control Panel</p>
      
      <form onsubmit="window.handleAdminLoginSubmit(event)">
        <div class="form-group">
          <label>Authorized Owner Email *</label>
          <input type="email" id="ad_email" value="gaming.hub.ma@gmail.com" required readonly style="opacity:0.8;">
        </div>

        <div class="form-group">
          <label>Admin Password *</label>
          <input type="password" id="ad_pass" required placeholder="Enter secure admin password">
        </div>

        <button type="submit" class="btn btn-primary" style="width:100%; margin-top:16px;">Login to Admin Panel</button>
      </form>
    </div>
  `;

  window.handleAdminLoginSubmit = async function(e) {
    e.preventDefault();
    try {
      const res = await window.api.adminLogin(
        document.getElementById('ad_email').value,
        document.getElementById('ad_pass').value
      );
      window.currentUser = res.user;
      window.showToast("Owner Admin authenticated successfully!", "success");
      window.router.navigate('/admin');
    } catch (err) {
      window.showToast(err.message || "Admin authorization failed", "error");
    }
  };
}

async function renderAdminDashboardView() {
  const container = document.getElementById('app');

  if (!window.currentUser || window.currentUser.role !== 'admin') {
    window.router.navigate('/admin-login');
    return;
  }

  container.innerHTML = `
    <div class="admin-layout">
      <!-- Admin Fixed Sidebar -->
      <aside class="admin-sidebar">
        <div style="font-family:var(--font-heading); color:var(--primary-cyan); font-weight:800; margin-bottom:20px; text-align:center;">
          👑 OWNER CMS
        </div>
        <div class="admin-nav-item active" onclick="adminCMS.loadTab('overview')"><i class="fas fa-chart-line"></i> Dashboard</div>
        <div class="admin-nav-item" onclick="adminCMS.loadTab('products')"><i class="fas fa-boxes"></i> Products</div>
        <div class="admin-nav-item" onclick="adminCMS.loadTab('categories')"><i class="fas fa-tags"></i> Categories</div>
        <div class="admin-nav-item" onclick="adminCMS.loadTab('orders')"><i class="fas fa-shopping-bag"></i> Orders</div>
        <div class="admin-nav-item" onclick="adminCMS.loadTab('inventory')"><i class="fas fa-warehouse"></i> Inventory</div>
        <div class="admin-nav-item" onclick="adminCMS.loadTab('pc-builder-rules')"><i class="fas fa-microchip"></i> PC Builder Rules</div>
        <div class="admin-nav-item" onclick="adminCMS.loadTab('customers')"><i class="fas fa-users"></i> Customers</div>
        <div class="admin-nav-item" onclick="adminCMS.loadTab('settings')"><i class="fas fa-cog"></i> Settings</div>
        <div class="admin-nav-item" onclick="adminCMS.loadTab('logs')"><i class="fas fa-history"></i> Audit Logs</div>
        <div class="admin-nav-item" style="color:#ff0055; margin-top:20px;" onclick="window.api.setToken(null); window.currentUser=null; window.router.navigate('/admin-login')">
          <i class="fas fa-sign-out-alt"></i> Logout
        </div>
      </aside>

      <!-- Main Admin Content Container -->
      <div id="adminTabContent"></div>
    </div>
  `;

  await window.adminCMS.init();
}


// Miscellaneous Static Pages (About & Contact)
async function renderAboutView() {
  document.getElementById('app').innerHTML = `
    <div class="admin-card" style="max-width:800px; margin:40px auto; padding:40px;">
      <h1 style="font-family:var(--font-heading); color:#fff; margin-bottom:16px;">About GAMING HUB MA</h1>
      <p style="color:var(--text-muted); line-height:1.8; margin-bottom:20px;">
        GAMING HUB MA is Morocco's flagship gaming hardware store located in Casablanca. We specialize in official gaming peripherals, mechanical keyboards, spatial headsets, ultra-fast gaming monitors, and high-end custom PC builds.
      </p>
    </div>
  `;
}

async function renderContactView() {
  document.getElementById('app').innerHTML = `
    <div class="admin-card" style="max-width:600px; margin:40px auto; padding:40px;">
      <h1 style="font-family:var(--font-heading); color:#fff; margin-bottom:16px;">Contact GAMING HUB MA</h1>
      <p style="color:var(--text-muted); margin-bottom:20px;">📍 Boulevard Zerktouni, Maarif, Casablanca, Morocco</p>
      <p style="color:var(--text-muted); margin-bottom:20px;">📞 Phone: +212 522-123456</p>
      <p style="color:var(--text-muted); margin-bottom:20px;">💬 WhatsApp: +212 612-345678</p>
      <p style="color:var(--text-muted); margin-bottom:20px;">✉️ Email: gaming.hub.ma@gmail.com</p>
    </div>
  `;
}
