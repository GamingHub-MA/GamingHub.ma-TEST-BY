// GAMING HUB MA - Interactive PC Builder Hardware Compatibility Engine

class PCBuilderEngine {
  constructor() {
    this.slots = [
      { key: 'CPU', name: 'Processor (CPU)', required: true, icon: 'fa-microchip' },
      { key: 'Motherboard', name: 'Motherboard', required: true, icon: 'fa-chess-board' },
      { key: 'RAM', name: 'Memory (RAM)', required: true, icon: 'fa-memory' },
      { key: 'GPU', name: 'Graphics Card (GPU)', required: true, icon: 'fa-gamepad' },
      { key: 'Storage', name: 'SSD / Storage', required: true, icon: 'fa-hdd' },
      { key: 'Power Supply', name: 'Power Supply (PSU)', required: true, icon: 'fa-plug' },
      { key: 'PC Case', name: 'PC Case', required: true, icon: 'fa-desktop' },
      { key: 'CPU Cooler', name: 'CPU Cooler', required: true, icon: 'fa-fan' }
    ];

    this.selectedComponents = {};
    this.allComponents = [];
    this.compatibility = {
      status: 'Compatible',
      is_compatible: true,
      errors: [],
      warnings: [],
      estimated_wattage: 100
    };
  }

  async init() {
    try {
      this.allComponents = await window.api.getPCComponents();
    } catch (err) {
      console.error("Failed to load PC Builder components:", err);
      window.showToast("Error loading PC components. Please try refreshing.", "error");
    }
  }

  selectComponent(slotKey, component) {
    if (component) {
      this.selectedComponents[slotKey] = component;
    } else {
      delete this.selectedComponents[slotKey];
    }
    this.evaluate();
  }

  resetBuild() {
    this.selectedComponents = {};
    this.evaluate();
  }

  async evaluate() {
    try {
      const result = await window.api.checkCompatibility(this.selectedComponents);
      this.compatibility = result;
    } catch (e) {
      console.error("Compatibility evaluation error:", e);
    }
    if (window.renderPCBuilderView) {
      window.renderPCBuilderView();
    }
  }

  getTotalPrice() {
    let total = 0;
    Object.values(this.selectedComponents).forEach(comp => {
      if (comp && comp.price) {
        total += comp.price;
      }
    });
    return total;
  }

  isBuildComplete() {
    const requiredSlots = this.slots.filter(s => s.required).map(s => s.key);
    return requiredSlots.every(slot => !!this.selectedComponents[slot]);
  }

  async addBuildToCart() {
    if (!this.isBuildComplete()) {
      window.showToast("Please select all required core components before adding build to cart.", "warning");
      return;
    }

    if (!this.compatibility.is_compatible) {
      window.showToast("Cannot add incompatible PC build to cart. Please resolve compatibility errors.", "error");
      return;
    }

    // Use primary component (CPU or GPU or Case) as main product reference or create custom build reference
    const mainComp = this.selectedComponents['CPU'] || this.selectedComponents['GPU'] || Object.values(this.selectedComponents)[0];
    const total = this.getTotalPrice();

    const pcBuildData = {
      build_name: `Custom PC Rig (${this.selectedComponents['CPU']?.name || 'Gaming Rig'})`,
      total_price: total,
      estimated_wattage: this.compatibility.estimated_wattage,
      components: this.selectedComponents
    };

    try {
      await window.api.addToCart(mainComp.id, 1, pcBuildData);
      window.showToast("🚀 Complete Custom PC Rig added to your shopping cart!", "success");
      window.updateCartBadge();
      window.router.navigate('/cart');
    } catch (err) {
      window.showToast(err.message || "Failed to add build to cart", "error");
    }
  }

  async saveBuildToAccount() {
    if (!window.currentUser) {
      window.showToast("Please login to save custom PC builds to your account.", "info");
      window.router.navigate('/login');
      return;
    }

    if (Object.keys(this.selectedComponents).length === 0) {
      window.showToast("Please select at least one component to save your build.", "warning");
      return;
    }

    const buildName = prompt("Enter a name for your custom PC build:", "My Gaming Dream Rig 2026") || "Custom Gaming Rig";
    
    try {
      await window.api.savePCBuild({
        build_name: buildName,
        components: this.selectedComponents,
        total_price: this.getTotalPrice(),
        estimated_wattage: this.compatibility.estimated_wattage,
        is_compatible: this.compatibility.is_compatible
      });
      window.showToast("✅ Custom PC Build saved to your account!", "success");
    } catch (err) {
      window.showToast(err.message || "Failed to save build", "error");
    }
  }
}

window.pcBuilder = new PCBuilderEngine();
