// GAMING HUB MA - Owner Admin CMS Panel Controller

class AdminCMSController {
  constructor() {
    this.currentTab = 'overview';
    this.dashboardData = null;
    this.products = [];
    this.orders = [];
    this.pcRules = [];
    this.banners = [];
  }

  async init() {
    if (!window.currentUser || window.currentUser.role !== 'admin') {
      window.router.navigate('/admin-login');
      return;
    }
    await this.loadTab(this.currentTab);
  }

  async loadTab(tabName) {
    this.currentTab = tabName;
    const container = document.getElementById('adminTabContent');
    if (!container) return;

    container.innerHTML = `<div class="admin-loading"><i class="fas fa-circle-notch fa-spin"></i> Loading ${tabName}...</div>`;

    try {
      if (tabName === 'overview') {
        await this.renderOverview(container);
      } else if (tabName === 'products') {
        await this.renderProducts(container);
      } else if (tabName === 'orders') {
        await this.renderOrders(container);
      } else if (tabName === 'categories') {
        await this.renderCategories(container);
      } else if (tabName === 'inventory') {
        await this.renderInventory(container);
      } else if (tabName === 'pc-builder-rules') {
        await this.renderPCRules(container);
      } else if (tabName === 'banners') {
        await this.renderBanners(container);
      } else if (tabName === 'settings') {
        await this.renderSettings(container);
      } else if (tabName === 'customers') {
        await this.renderCustomers(container);
      } else if (tabName === 'logs') {
        await this.renderLogs(container);
      }
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">Failed to load ${tabName}: ${err.message}</div>`;
    }
  }

  async renderOverview(container) {
    const data = await window.api.getAdminDashboard();
    this.dashboardData = data;

    container.innerHTML = `
      <div class="admin-overview">
        <h2><i class="fas fa-chart-line"></i> Dashboard Overview</h2>
        
        <div class="metrics-grid">
          <div class="metric-card metric-revenue">
            <div class="metric-icon"><i class="fas fa-coins"></i></div>
            <div class="metric-info">
              <span class="metric-label">Total Revenue</span>
              <span class="metric-value">${data.revenue.toLocaleString()} MAD</span>
            </div>
          </div>

          <div class="metric-card metric-orders">
            <div class="metric-icon"><i class="fas fa-shopping-bag"></i></div>
            <div class="metric-info">
              <span class="metric-label">Total Orders</span>
              <span class="metric-value">${data.total_orders}</span>
            </div>
          </div>

          <div class="metric-card metric-pending">
            <div class="metric-icon"><i class="fas fa-clock"></i></div>
            <div class="metric-info">
              <span class="metric-label">Pending Orders</span>
              <span class="metric-value">${data.pending_orders}</span>
            </div>
          </div>

          <div class="metric-card metric-products">
            <div class="metric-icon"><i class="fas fa-boxes"></i></div>
            <div class="metric-info">
              <span class="metric-label">Active Products</span>
              <span class="metric-value">${data.total_products}</span>
            </div>
          </div>

          <div class="metric-card metric-lowstock">
            <div class="metric-icon"><i class="fas fa-exclamation-triangle"></i></div>
            <div class="metric-info">
              <span class="metric-label">Low Stock Alerts</span>
              <span class="metric-value">${data.low_stock_products}</span>
            </div>
          </div>

          <div class="metric-card metric-customers">
            <div class="metric-icon"><i class="fas fa-users"></i></div>
            <div class="metric-info">
              <span class="metric-label">Registered Customers</span>
              <span class="metric-value">${data.total_customers}</span>
            </div>
          </div>
        </div>

        <div class="admin-grid-2">
          <div class="admin-card">
            <h3><i class="fas fa-receipt"></i> Recent Customer Orders</h3>
            <div class="table-responsive">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Customer</th>
                    <th>City</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  ${data.recent_orders.map(o => `
                    <tr>
                      <td><strong>${o.order_number}</strong></td>
                      <td>${o.customer_name}<br><small>${o.phone}</small></td>
                      <td>${o.city}</td>
                      <td><strong>${o.total.toLocaleString()} MAD</strong></td>
                      <td><span class="badge badge-status badge-${o.order_status.toLowerCase()}">${o.order_status}</span></td>
                      <td><small>${new Date(o.created_at).toLocaleDateString()}</small></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="admin-card">
            <h3><i class="fas fa-fire"></i> Top Selling Gear</h3>
            <div class="table-responsive">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Units Sold</th>
                    <th>Total Sales</th>
                  </tr>
                </thead>
                <tbody>
                  ${data.best_sellers.length ? data.best_sellers.map(b => `
                    <tr>
                      <td>${b.product_name}</td>
                      <td><span class="badge badge-cyan">${b.total_sold} units</span></td>
                      <td><strong>${b.total_revenue.toLocaleString()} MAD</strong></td>
                    </tr>
                  `).join('') : '<tr><td colspan="3">No sales records yet.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  async renderProducts(container) {
    const products = await window.api.getAdminProducts();
    const categories = await window.api.getCategories();
    const brands = await window.api.getBrands();
    this.products = products;

    container.innerHTML = `
      <div class="admin-products-view">
        <div class="admin-header-row">
          <h2><i class="fas fa-boxes"></i> Store Product Management</h2>
          <button class="btn btn-primary" onclick="adminCMS.openProductModal()"><i class="fas fa-plus"></i> Add New Product</button>
        </div>

        <div class="admin-card">
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Brand</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>SKU</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${products.map(p => `
                  <tr>
                    <td><img src="${p.primary_image || p.image_url}" class="admin-thumb" alt="${p.name}"></td>
                    <td><strong>${p.name}</strong> ${p.is_featured ? '<span class="badge badge-featured">Featured</span>' : ''}</td>
                    <td>${p.category_name}</td>
                    <td>${p.brand_name}</td>
                    <td><strong>${p.price} MAD</strong> ${p.old_price ? `<del class="old-price">${p.old_price} MAD</del>` : ''}</td>
                    <td><span class="badge ${p.stock <= p.min_stock_alert ? 'badge-danger' : 'badge-success'}">${p.stock} units</span></td>
                    <td><code>${p.sku}</code></td>
                    <td><span class="badge ${p.is_published ? 'badge-success' : 'badge-warning'}">${p.is_published ? 'Published' : 'Hidden'}</span></td>
                    <td>
                      <button class="btn-sm btn-edit" onclick="adminCMS.openProductModal(${p.id})"><i class="fas fa-edit"></i> Edit</button>
                      <button class="btn-sm btn-delete" onclick="adminCMS.deleteProduct(${p.id}, '${p.name.replace(/'/g, "\\'")}')"><i class="fas fa-trash"></i></button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  async openProductModal(productId = null) {
    const product = productId ? this.products.find(p => p.id === productId) : null;
    const categories = await window.api.getCategories();
    const brands = await window.api.getBrands();

    const modalHTML = `
      <div class="modal-overlay" id="productModal">
        <div class="modal-card">
          <div class="modal-header">
            <h3>${product ? 'Edit Product' : 'Add New Product'}</h3>
            <button class="modal-close" onclick="document.getElementById('productModal').remove()">&times;</button>
          </div>
          <form id="productForm" onsubmit="adminCMS.saveProduct(event, ${productId})">
            <div class="form-grid">
              <div class="form-group span-2">
                <label>Product Name *</label>
                <input type="text" id="p_name" value="${product ? product.name : ''}" required>
              </div>

              <div class="form-group">
                <label>Category *</label>
                <select id="p_category" required>
                  ${categories.map(c => `<option value="${c.id}" ${product && product.category_id === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
                </select>
              </div>

              <div class="form-group">
                <label>Brand *</label>
                <select id="p_brand" required>
                  ${brands.map(b => `<option value="${b.id}" ${product && product.brand_id === b.id ? 'selected' : ''}>${b.name}</option>`).join('')}
                </select>
              </div>

              <div class="form-group">
                <label>Price (MAD) *</label>
                <input type="number" step="0.01" id="p_price" value="${product ? product.price : ''}" required>
              </div>

              <div class="form-group">
                <label>Original Price (MAD)</label>
                <input type="number" step="0.01" id="p_old_price" value="${product && product.old_price ? product.old_price : ''}">
              </div>

              <div class="form-group">
                <label>Discount %</label>
                <input type="number" id="p_discount" value="${product ? product.discount : 0}">
              </div>

              <div class="form-group">
                <label>Stock Quantity *</label>
                <input type="number" id="p_stock" value="${product ? product.stock : 10}" required>
              </div>

              <div class="form-group">
                <label>SKU Code</label>
                <input type="text" id="p_sku" value="${product ? product.sku : ''}" placeholder="e.g. LOGI-G502-HERO">
              </div>

              <div class="form-group span-2">
                <label>Product Image URL *</label>
                <input type="text" id="p_image" value="${product ? (product.primary_image || product.image_url) : '/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg'}" required>
              </div>

              <div class="form-group span-2">
                <label>Product Description</label>
                <textarea id="p_description" rows="3">${product ? product.description : ''}</textarea>
              </div>

              <div class="form-group span-2 checkbox-group">
                <label><input type="checkbox" id="p_featured" ${product && product.is_featured ? 'checked' : ''}> Featured Product</label>
                <label><input type="checkbox" id="p_bestseller" ${product && product.is_bestseller ? 'checked' : ''}> Best Seller</label>
                <label><input type="checkbox" id="p_new" ${product && product.is_new_arrival ? 'checked' : ''}> New Arrival</label>
                <label><input type="checkbox" id="p_offer" ${product && product.is_special_offer ? 'checked' : ''}> Special Offer</label>
              </div>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn btn-secondary" onclick="document.getElementById('productModal').remove()">Cancel</button>
              <button type="submit" class="btn btn-primary">${product ? 'Save Changes' : 'Create Product'}</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  async saveProduct(e, productId) {
    e.preventDefault();
    const data = {
      name: document.getElementById('p_name').value,
      category_id: parseInt(document.getElementById('p_category').value),
      brand_id: parseInt(document.getElementById('p_brand').value),
      price: parseFloat(document.getElementById('p_price').value),
      old_price: document.getElementById('p_old_price').value ? parseFloat(document.getElementById('p_old_price').value) : null,
      discount: parseInt(document.getElementById('p_discount').value) || 0,
      stock: parseInt(document.getElementById('p_stock').value),
      sku: document.getElementById('p_sku').value,
      image_url: document.getElementById('p_image').value,
      description: document.getElementById('p_description').value,
      is_featured: document.getElementById('p_featured').checked,
      is_bestseller: document.getElementById('p_bestseller').checked,
      is_new_arrival: document.getElementById('p_new').checked,
      is_special_offer: document.getElementById('p_offer').checked
    };

    try {
      if (productId) {
        await window.api.updateAdminProduct(productId, data);
        window.showToast("Product updated successfully!", "success");
      } else {
        await window.api.createAdminProduct(data);
        window.showToast("New product created successfully!", "success");
      }
      document.getElementById('productModal').remove();
      this.loadTab('products');
    } catch (err) {
      window.showToast(err.message || "Failed to save product", "error");
    }
  }

  async deleteProduct(productId, name) {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      await window.api.deleteAdminProduct(productId);
      window.showToast("Product deleted.", "info");
      this.loadTab('products');
    } catch (err) {
      window.showToast(err.message || "Failed to delete product", "error");
    }
  }

  async renderOrders(container) {
    const orders = await window.api.getAdminOrders();
    this.orders = orders;

    container.innerHTML = `
      <div class="admin-orders-view">
        <h2><i class="fas fa-shopping-bag"></i> Customer Orders Management</h2>

        <div class="admin-card">
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer Info</th>
                  <th>Items & Build Details</th>
                  <th>Total Amount</th>
                  <th>Payment</th>
                  <th>Order Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${orders.map(o => `
                  <tr>
                    <td><strong>${o.order_number}</strong><br><small>${new Date(o.created_at).toLocaleString()}</small></td>
                    <td>
                      <strong>${o.customer_name}</strong><br>
                      📞 ${o.phone}<br>
                      📍 ${o.address}, ${o.city}
                    </td>
                    <td>
                      <ul class="order-items-mini">
                        ${o.items.map(i => `
                          <li>
                            ${i.quantity}x ${i.product_name} (${i.price} MAD)
                            ${i.is_pc_build ? '<span class="badge badge-purple">Custom PC Build</span>' : ''}
                          </li>
                        `).join('')}
                      </ul>
                    </td>
                    <td><strong>${o.total.toLocaleString()} MAD</strong></td>
                    <td><span class="badge badge-cyan">${o.payment_method}</span></td>
                    <td>
                      <select class="status-select select-${o.order_status.toLowerCase()}" onchange="adminCMS.updateOrderStatus(${o.id}, this.value)">
                        <option value="Pending" ${o.order_status === 'Pending' ? 'selected' : ''}>Pending</option>
                        <option value="Confirmed" ${o.order_status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
                        <option value="Preparing" ${o.order_status === 'Preparing' ? 'selected' : ''}>Preparing</option>
                        <option value="Shipped" ${o.order_status === 'Shipped' ? 'selected' : ''}>Shipped</option>
                        <option value="Out for Delivery" ${o.order_status === 'Out for Delivery' ? 'selected' : ''}>Out for Delivery</option>
                        <option value="Delivered" ${o.order_status === 'Delivered' ? 'selected' : ''}>Delivered</option>
                        <option value="Cancelled" ${o.order_status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
                      </select>
                    </td>
                    <td>
                      <button class="btn-sm btn-secondary" onclick="alert('Order Notes: ${o.notes || 'None'}')">Notes</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  async updateOrderStatus(orderId, status) {
    try {
      await window.api.updateAdminOrderStatus(orderId, status);
      window.showToast(`Order status updated to ${status}!`, "success");
    } catch (err) {
      window.showToast(err.message || "Failed to update order status", "error");
    }
  }

  async renderPCRules(container) {
    const rules = await window.api.getAdminPCRules();
    this.pcRules = rules;

    container.innerHTML = `
      <div class="admin-pc-rules-view">
        <div class="admin-header-row">
          <h2><i class="fas fa-microchip"></i> PC Builder Compatibility Rules Engine</h2>
          <button class="btn btn-primary" onclick="adminCMS.openRuleModal()"><i class="fas fa-plus"></i> Add New Rule</button>
        </div>

        <div class="admin-card">
          <p class="admin-subtitle">Manage dynamic socket, form-factor, power, and dimensional compatibility constraints evaluated in the customer PC Builder.</p>
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Rule Name</th>
                  <th>Comp 1</th>
                  <th>Comp 2</th>
                  <th>Checked Attributes</th>
                  <th>Operator</th>
                  <th>Error Message Shown to Customer</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${rules.map(r => `
                  <tr>
                    <td><strong>${r.rule_name}</strong></td>
                    <td><span class="badge badge-purple">${r.comp1_type}</span></td>
                    <td><span class="badge badge-cyan">${r.comp2_type}</span></td>
                    <td><code>${r.attr1} ↔ ${r.attr2}</code></td>
                    <td><code>${r.rule_operator}</code></td>
                    <td><small class="text-warning">${r.error_message}</small></td>
                    <td>
                      <button class="btn-sm btn-delete" onclick="adminCMS.deletePCRule(${r.id})"><i class="fas fa-trash"></i></button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  async openRuleModal() {
    const modalHTML = `
      <div class="modal-overlay" id="ruleModal">
        <div class="modal-card">
          <div class="modal-header">
            <h3>Add Hardware Compatibility Rule</h3>
            <button class="modal-close" onclick="document.getElementById('ruleModal').remove()">&times;</button>
          </div>
          <form id="ruleForm" onsubmit="adminCMS.savePCRule(event)">
            <div class="form-grid">
              <div class="form-group span-2">
                <label>Rule Name *</label>
                <input type="text" id="r_name" placeholder="e.g. CPU Socket vs Motherboard Socket" required>
              </div>

              <div class="form-group">
                <label>Component 1 Type *</label>
                <select id="r_c1" required>
                  <option value="CPU">CPU</option>
                  <option value="Motherboard">Motherboard</option>
                  <option value="RAM">RAM</option>
                  <option value="GPU">GPU</option>
                  <option value="PC Case">PC Case</option>
                  <option value="CPU Cooler">CPU Cooler</option>
                  <option value="Power Supply">Power Supply</option>
                </select>
              </div>

              <div class="form-group">
                <label>Component 2 Type *</label>
                <select id="r_c2" required>
                  <option value="Motherboard">Motherboard</option>
                  <option value="CPU">CPU</option>
                  <option value="RAM">RAM</option>
                  <option value="GPU">GPU</option>
                  <option value="PC Case">PC Case</option>
                  <option value="CPU Cooler">CPU Cooler</option>
                  <option value="Power Supply">Power Supply</option>
                </select>
              </div>

              <div class="form-group">
                <label>Comp 1 Attribute *</label>
                <input type="text" id="r_a1" placeholder="e.g. socket, ram_type, gpu_length_mm" required>
              </div>

              <div class="form-group">
                <label>Comp 2 Attribute *</label>
                <input type="text" id="r_a2" placeholder="e.g. socket, ram_type, case_gpu_clearance_mm" required>
              </div>

              <div class="form-group">
                <label>Operator *</label>
                <select id="r_op" required>
                  <option value="EQUALS">EQUALS (Must Match)</option>
                  <option value="LESS_THAN_EQUAL">LESS THAN OR EQUAL (Clearance Check)</option>
                </select>
              </div>

              <div class="form-group span-2">
                <label>Incompatibility Error Message *</label>
                <input type="text" id="r_err" placeholder="Message shown to user when check fails" required>
              </div>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn btn-secondary" onclick="document.getElementById('ruleModal').remove()">Cancel</button>
              <button type="submit" class="btn btn-primary">Create Rule</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  async savePCRule(e) {
    e.preventDefault();
    const data = {
      rule_name: document.getElementById('r_name').value,
      comp1_type: document.getElementById('r_c1').value,
      comp2_type: document.getElementById('r_c2').value,
      attr1: document.getElementById('r_a1').value,
      attr2: document.getElementById('r_a2').value,
      rule_operator: document.getElementById('r_op').value,
      error_message: document.getElementById('r_err').value
    };

    try {
      await window.api.createAdminPCRule(data);
      window.showToast("Compatibility rule added!", "success");
      document.getElementById('ruleModal').remove();
      this.loadTab('pc-builder-rules');
    } catch (err) {
      window.showToast(err.message || "Failed to save rule", "error");
    }
  }

  async deletePCRule(ruleId) {
    if (!confirm("Delete this compatibility rule?")) return;
    try {
      await window.api.deleteAdminPCRule(ruleId);
      window.showToast("Rule deleted.", "info");
      this.loadTab('pc-builder-rules');
    } catch (err) {
      window.showToast(err.message || "Failed to delete rule", "error");
    }
  }

  async renderSettings(container) {
    const settings = await window.api.getSettings();

    container.innerHTML = `
      <div class="admin-settings-view">
        <h2><i class="fas fa-cog"></i> Live Website Settings & Configuration</h2>

        <div class="admin-card">
          <form id="settingsForm" onsubmit="adminCMS.saveSettings(event)">
            <div class="form-grid">
              <div class="form-group">
                <label>Store Name</label>
                <input type="text" id="s_store_name" value="${settings.store_name || 'GAMING HUB MA'}">
              </div>

              <div class="form-group">
                <label>Owner Email Address</label>
                <input type="email" id="s_email" value="${settings.email || 'gaming.hub.ma@gmail.com'}" readonly>
              </div>

              <div class="form-group">
                <label>WhatsApp Hotline</label>
                <input type="text" id="s_whatsapp" value="${settings.whatsapp_number || '+212612345678'}">
              </div>

              <div class="form-group">
                <label>Phone Number</label>
                <input type="text" id="s_phone" value="${settings.phone_number || '+212522123456'}">
              </div>

              <div class="form-group span-2">
                <label>Store Address (Morocco)</label>
                <input type="text" id="s_address" value="${settings.address || 'Boulevard Zerktouni, Maarif, Casablanca, Morocco'}">
              </div>

              <div class="form-group span-2">
                <label>Delivery Messaging Text</label>
                <input type="text" id="s_delivery" value="${settings.delivery_info || '24-48h Fast Shipping across all Moroccan cities'}">
              </div>

              <div class="form-group">
                <label>Instagram URL</label>
                <input type="text" id="s_insta" value="${settings.instagram_url || 'https://www.instagram.com/gaming_hub.ma'}">
              </div>

              <div class="form-group">
                <label>Facebook URL</label>
                <input type="text" id="s_fb" value="${settings.facebook_url || 'https://facebook.com/gaminghubma'}">
              </div>

              <div class="form-group span-2 checkbox-group">
                <label><input type="checkbox" id="s_reg" ${settings.registration_enabled === 'true' ? 'checked' : ''}> Allow Customer Registration</label>
                <label><input type="checkbox" id="s_wish" ${settings.wishlist_enabled === 'true' ? 'checked' : ''}> Enable Wishlist Feature</label>
                <label><input type="checkbox" id="s_pcb" ${settings.pc_builder_enabled === 'true' ? 'checked' : ''}> Enable PC Builder Engine</label>
              </div>
            </div>

            <div class="modal-actions" style="margin-top:20px;">
              <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save All Website Settings</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  async saveSettings(e) {
    e.preventDefault();
    const data = {
      store_name: document.getElementById('s_store_name').value,
      whatsapp_number: document.getElementById('s_whatsapp').value,
      phone_number: document.getElementById('s_phone').value,
      address: document.getElementById('s_address').value,
      delivery_info: document.getElementById('s_delivery').value,
      instagram_url: document.getElementById('s_insta').value,
      facebook_url: document.getElementById('s_fb').value,
      registration_enabled: document.getElementById('s_reg').checked ? 'true' : 'false',
      wishlist_enabled: document.getElementById('s_wish').checked ? 'true' : 'false',
      pc_builder_enabled: document.getElementById('s_pcb').checked ? 'true' : 'false'
    };

    try {
      await window.api.updateAdminSettings(data);
      window.showToast("Website settings updated live!", "success");
    } catch (err) {
      window.showToast(err.message || "Failed to update settings", "error");
    }
  }

  async renderLogs(container) {
    const logs = await window.api.getAdminLogs();

    container.innerHTML = `
      <div class="admin-logs-view">
        <h2><i class="fas fa-history"></i> Admin Activity Audit Log</h2>

        <div class="admin-card">
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                ${logs.map(l => `
                  <tr>
                    <td><small>${new Date(l.timestamp).toLocaleString()}</small></td>
                    <td><span class="badge badge-cyan">${l.action}</span></td>
                    <td>${l.details}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  async renderCategories(container) {
    const categories = await window.api.getCategories();
    container.innerHTML = `
      <div class="admin-categories-view">
        <div class="admin-header-row">
          <h2><i class="fas fa-tags"></i> Category Management</h2>
        </div>
        <div class="admin-card">
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Category Name</th>
                  <th>Slug</th>
                  <th>Products Count</th>
                </tr>
              </thead>
              <tbody>
                ${categories.map(c => `
                  <tr>
                    <td><img src="${c.image}" class="admin-thumb" alt="${c.name}"></td>
                    <td><strong>${c.name}</strong></td>
                    <td><code>${c.slug}</code></td>
                    <td><span class="badge badge-purple">${c.product_count} products</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  async renderCustomers(container) {
    const customers = await window.api.getAdminCustomers();
    container.innerHTML = `
      <div class="admin-customers-view">
        <h2><i class="fas fa-users"></i> Registered Moroccan Customers</h2>
        <div class="admin-card">
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Customer Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>City</th>
                  <th>Total Orders</th>
                  <th>Total Spent</th>
                </tr>
              </thead>
              <tbody>
                ${customers.map(c => `
                  <tr>
                    <td><strong>${c.full_name}</strong></td>
                    <td>${c.email}</td>
                    <td>${c.phone || 'N/A'}</td>
                    <td>${c.city || 'N/A'}</td>
                    <td><span class="badge badge-cyan">${c.total_orders} orders</span></td>
                    <td><strong>${c.total_spent.toLocaleString()} MAD</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  async renderInventory(container) {
    const products = await window.api.getAdminProducts();
    container.innerHTML = `
      <div class="admin-inventory-view">
        <h2><i class="fas fa-warehouse"></i> Inventory & Stock Alerts</h2>
        <div class="admin-card">
          <div class="table-responsive">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Current Stock</th>
                  <th>Alert Threshold</th>
                  <th>Stock Status</th>
                </tr>
              </thead>
              <tbody>
                ${products.map(p => `
                  <tr>
                    <td><strong>${p.name}</strong></td>
                    <td><code>${p.sku}</code></td>
                    <td><strong>${p.stock} units</strong></td>
                    <td>${p.min_stock_alert} units</td>
                    <td>
                      ${p.stock <= 0 ? '<span class="badge badge-danger">Out of Stock</span>' : 
                        p.stock <= p.min_stock_alert ? '<span class="badge badge-warning">Low Stock Warning</span>' : 
                        '<span class="badge badge-success">Sufficient Stock</span>'}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }
}

window.adminCMS = new AdminCMSController();
