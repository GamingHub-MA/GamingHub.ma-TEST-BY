// GAMING HUB MA - API Integration Client

class APIClient {
  constructor() {
    this.baseURL = '/api';
    this.token = localStorage.getItem('gh_token') || null;
    this.sessionId = localStorage.getItem('gh_session_id') || this.generateSessionId();
  }

  generateSessionId() {
    const sid = 'sess_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
    localStorage.setItem('gh_session_id', sid);
    return sid;
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('gh_token', token);
    } else {
      localStorage.removeItem('gh_token');
    }
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const headers = options.headers || {};

    headers['Content-Type'] = 'application/json';
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const config = {
      ...options,
      headers
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'API Request failed');
      }

      return data;
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err);
      throw err;
    }
  }

  // Auth
  async login(email, password) {
    const res = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.setToken(res.token);
    return res;
  }

  async adminLogin(email, password) {
    const res = await this.request('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.setToken(res.token);
    return res;
  }

  async register(userData) {
    const res = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
    this.setToken(res.token);
    return res;
  }

  async getMe() {
    if (!this.token) return { user: null };
    try {
      return await this.request('/auth/me');
    } catch (e) {
      this.setToken(null);
      return { user: null };
    }
  }

  async updateProfile(profileData) {
    return await this.request('/auth/update-profile', {
      method: 'PUT',
      body: JSON.stringify(profileData)
    });
  }

  // Store & Banners
  async getSettings() {
    return await this.request('/settings');
  }

  async getBanners() {
    return await this.request('/banners');
  }

  // Products & Categories
  async getProducts(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/products?${queryString}`);
  }

  async getProductDetail(idOrSlug) {
    return await this.request(`/products/${idOrSlug}`);
  }

  async getCategories() {
    return await this.request('/categories');
  }

  async getBrands() {
    return await this.request('/brands');
  }

  async addReview(productId, rating, comment) {
    return await this.request(`/products/${productId}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment })
    });
  }

  // Wishlist
  async getWishlist() {
    return await this.request('/wishlist');
  }

  async toggleWishlist(productId) {
    return await this.request('/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId })
    });
  }

  // Cart
  async getCart() {
    return await this.request(`/cart?session_id=${this.sessionId}`);
  }

  async addToCart(productId, quantity = 1, pcBuildJson = null) {
    return await this.request('/cart/add', {
      method: 'POST',
      body: JSON.stringify({
        product_id: productId,
        quantity,
        session_id: this.sessionId,
        pc_build_json: pcBuildJson
      })
    });
  }

  async updateCartItem(cartId, quantity) {
    return await this.request('/cart/update', {
      method: 'PUT',
      body: JSON.stringify({ cart_id: cartId, quantity })
    });
  }

  async removeCartItem(cartId) {
    return await this.request(`/cart/remove/${cartId}`, {
      method: 'DELETE'
    });
  }

  // Checkout & Orders
  async checkout(checkoutData) {
    return await this.request('/orders/checkout', {
      method: 'POST',
      body: JSON.stringify({
        ...checkoutData,
        session_id: this.sessionId
      })
    });
  }

  async trackOrder(orderNumber, phone) {
    return await this.request(`/orders/track?order_number=${encodeURIComponent(orderNumber)}&phone=${encodeURIComponent(phone)}`);
  }

  async getUserOrders() {
    return await this.request('/user/orders');
  }

  // PC Builder
  async getPCComponents() {
    return await this.request('/pc-builder/components');
  }

  async checkCompatibility(selectedComponents) {
    return await this.request('/pc-builder/compatibility-check', {
      method: 'POST',
      body: JSON.stringify(selectedComponents)
    });
  }

  async getSavedBuilds() {
    return await this.request('/pc-builder/saved');
  }

  async savePCBuild(buildData) {
    return await this.request('/pc-builder/saved', {
      method: 'POST',
      body: JSON.stringify(buildData)
    });
  }

  // Admin Endpoints
  async getAdminDashboard() {
    return await this.request('/admin/dashboard');
  }

  async getAdminProducts() {
    return await this.request('/admin/products');
  }

  async createAdminProduct(productData) {
    return await this.request('/admin/products', {
      method: 'POST',
      body: JSON.stringify(productData)
    });
  }

  async updateAdminProduct(productId, productData) {
    return await this.request(`/admin/products/${productId}`, {
      method: 'PUT',
      body: JSON.stringify(productData)
    });
  }

  async deleteAdminProduct(productId) {
    return await this.request(`/admin/products/${productId}`, {
      method: 'DELETE'
    });
  }

  async createAdminCategory(categoryData) {
    return await this.request('/admin/categories', {
      method: 'POST',
      body: JSON.stringify(categoryData)
    });
  }

  async deleteAdminCategory(categoryId) {
    return await this.request('/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ category_id: categoryId })
    });
  }

  async getAdminOrders() {
    return await this.request('/admin/orders');
  }

  async updateAdminOrderStatus(orderId, status) {
    return await this.request('/admin/orders', {
      method: 'PUT',
      body: JSON.stringify({ order_id: orderId, order_status: status })
    });
  }

  async getAdminPCRules() {
    return await this.request('/admin/pc-builder/rules');
  }

  async createAdminPCRule(ruleData) {
    return await this.request('/admin/pc-builder/rules', {
      method: 'POST',
      body: JSON.stringify(ruleData)
    });
  }

  async deleteAdminPCRule(ruleId) {
    return await this.request('/admin/pc-builder/rules', {
      method: 'DELETE',
      body: JSON.stringify({ rule_id: ruleId })
    });
  }

  async getAdminBanners() {
    return await this.request('/admin/banners');
  }

  async createAdminBanner(bannerData) {
    return await this.request('/admin/banners', {
      method: 'POST',
      body: JSON.stringify(bannerData)
    });
  }

  async deleteAdminBanner(bannerId) {
    return await this.request('/admin/banners', {
      method: 'DELETE',
      body: JSON.stringify({ banner_id: bannerId })
    });
  }

  async updateAdminSettings(settingsData) {
    return await this.request('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settingsData)
    });
  }

  async getAdminCustomers() {
    return await this.request('/admin/customers');
  }

  async getAdminLogs() {
    return await this.request('/admin/logs');
  }
}

window.api = new APIClient();
