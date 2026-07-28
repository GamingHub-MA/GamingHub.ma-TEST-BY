import sqlite3
import os
import hashlib
import json
import uuid

DB_PATH = os.path.join(os.path.dirname(__file__), 'database.db')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def hash_password(password):
    return hashlib.sha256(password.encode('utf-8')).hexdigest()

def init_db():
    conn = get_db()
    cursor = conn.cursor()

    # Users Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        phone TEXT,
        city TEXT,
        address TEXT,
        role TEXT NOT NULL DEFAULT 'customer',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')

    # Categories Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        image TEXT,
        description TEXT
    )
    ''')

    # Brands Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS brands (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        logo TEXT
    )
    ''')

    # Products Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        category_id INTEGER NOT NULL,
        brand_id INTEGER NOT NULL,
        price REAL NOT NULL,
        old_price REAL,
        discount INTEGER DEFAULT 0,
        stock INTEGER NOT NULL DEFAULT 10,
        min_stock_alert INTEGER DEFAULT 3,
        sku TEXT UNIQUE NOT NULL,
        description TEXT,
        short_description TEXT,
        is_featured INTEGER DEFAULT 0,
        is_bestseller INTEGER DEFAULT 0,
        is_new_arrival INTEGER DEFAULT 0,
        is_special_offer INTEGER DEFAULT 0,
        is_published INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories (id),
        FOREIGN KEY (brand_id) REFERENCES brands (id)
    )
    ''')

    # Product Images Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS product_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        image_url TEXT NOT NULL,
        is_primary INTEGER DEFAULT 0,
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
    )
    ''')

    # Product Specifications Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS product_specs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        spec_key TEXT NOT NULL,
        spec_value TEXT NOT NULL,
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
    )
    ''')

    # Cart Items Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS cart_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        session_id TEXT,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        pc_build_json TEXT,
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
    )
    ''')

    # Wishlist Items Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS wishlist_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, product_id),
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
    )
    ''')

    # Orders Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_number TEXT UNIQUE NOT NULL,
        user_id INTEGER,
        customer_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        city TEXT NOT NULL,
        address TEXT NOT NULL,
        notes TEXT,
        subtotal REAL NOT NULL,
        shipping REAL DEFAULT 0,
        discount REAL DEFAULT 0,
        total REAL NOT NULL,
        payment_method TEXT DEFAULT 'Cash on Delivery',
        order_status TEXT DEFAULT 'Pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')

    # Order Items Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        product_name TEXT NOT NULL,
        price REAL NOT NULL,
        quantity INTEGER NOT NULL,
        is_pc_build INTEGER DEFAULT 0,
        pc_build_details TEXT,
        FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
    )
    ''')

    # Saved PC Builds Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS saved_pc_builds (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        build_name TEXT NOT NULL,
        components_json TEXT NOT NULL,
        total_price REAL NOT NULL,
        estimated_wattage INTEGER NOT NULL,
        is_compatible INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
    ''')

    # PC Components Attributes Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS pc_components (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER UNIQUE NOT NULL,
        component_type TEXT NOT NULL,
        socket TEXT,
        ram_type TEXT,
        max_ram_speed INTEGER,
        ram_slots INTEGER,
        form_factor TEXT,
        gpu_length_mm INTEGER,
        case_gpu_clearance_mm INTEGER,
        psu_wattage INTEGER,
        tdp_wattage INTEGER,
        cooler_height_mm INTEGER,
        case_cooler_clearance_mm INTEGER,
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
    )
    ''')

    # Compatibility Rules Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS compatibility_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        rule_name TEXT NOT NULL,
        comp1_type TEXT NOT NULL,
        comp2_type TEXT NOT NULL,
        attr1 TEXT NOT NULL,
        attr2 TEXT NOT NULL,
        rule_operator TEXT NOT NULL DEFAULT 'EQUALS',
        error_message TEXT NOT NULL
    )
    ''')

    # Reviews Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        customer_name TEXT NOT NULL,
        rating INTEGER NOT NULL,
        comment TEXT NOT NULL,
        is_approved INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    )
    ''')

    # Banners Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS homepage_banners (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        banner_type TEXT NOT NULL DEFAULT 'hero',
        title TEXT NOT NULL,
        subtitle TEXT,
        image_url TEXT NOT NULL,
        button_text TEXT,
        button_link TEXT,
        is_active INTEGER DEFAULT 1,
        display_order INTEGER DEFAULT 0
    )
    ''')

    # Store Settings Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS store_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )
    ''')

    # Activity Logs Table
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        action TEXT NOT NULL,
        details TEXT NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    ''')

    conn.commit()
    conn.close()
    print("Database tables initialized successfully.")

def seed_db():
    conn = get_db()
    cursor = conn.cursor()

    # Seed Admin User if not existing
    cursor.execute("SELECT id FROM users WHERE email = ?", ('gaming.hub.ma@gmail.com',))
    if not cursor.fetchone():
        admin_pass = os.environ.get('ADMIN_PASSWORD', 'GamingHub2026!Owner')
        cursor.execute('''
        INSERT INTO users (email, password_hash, full_name, phone, city, address, role)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', ('gaming.hub.ma@gmail.com', hash_password(admin_pass), 'Owner Admin', '+212 600-000000', 'Casablanca', 'Gaming Hub MA Headquarters', 'admin'))

    # Seed Default Customer User
    cursor.execute("SELECT id FROM users WHERE email = ?", ('gamer@gmail.com',))
    if not cursor.fetchone():
        cursor.execute('''
        INSERT INTO users (email, password_hash, full_name, phone, city, address, role)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', ('gamer@gmail.com', hash_password('password123'), 'Youssef El Amrani', '+212 661-123456', 'Casablanca', 'Boulevard Anfa, Res Palmier N12', 'customer'))

    # Seed Store Settings
    settings_data = {
        'store_name': 'GAMING HUB MA',
        'store_tagline': 'Morocco\'s premier destination for high-end gaming accessories, mechanical keyboards, mice, headsets and PC components.',
        'whatsapp_number': '+212612345678',
        'phone_number': '+212522123456',
        'email': 'gaming.hub.ma@gmail.com',
        'address': 'Boulevard Zerktouni, Maarif, Casablanca, Morocco',
        'city': 'Casablanca',
        'delivery_info': '24-48h Fast Shipping across all Moroccan cities (Casablanca, Rabat, Marrakech, Tangier, Agadir, Fes, etc.)',
        'cod_info': 'Cash on Delivery available nationwide. Pay safely when your package arrives.',
        'instagram_url': 'https://www.instagram.com/gaming_hub.ma',
        'facebook_url': 'https://facebook.com/gaminghubma',
        'tiktok_url': 'https://tiktok.com/@gaminghubma',
        'youtube_url': 'https://youtube.com/@gaminghubma',
        'maintenance_mode': 'false',
        'registration_enabled': 'true',
        'wishlist_enabled': 'true',
        'pc_builder_enabled': 'true',
        'firebase_apiKey': 'AIzaSyAUn-6xvXYDh1TA36nRjOexj21eu6wZGqU',
        'firebase_authDomain': 'gaminghub-c42c4.firebaseapp.com',
        'firebase_databaseURL': 'https://gaminghub-c42c4-default-rtdb.europe-west1.firebasedatabase.app',
        'firebase_projectId': 'gaminghub-c42c4',
        'firebase_storageBucket': 'gaminghub-c42c4.firebasestorage.app',
        'firebase_messagingSenderId': '896983384086',
        'firebase_appId': '1:896983384086:web:b372f859bb2b42c6807537',
        'firebase_measurementId': 'G-C719XYMN7C'
    }
    for k, v in settings_data.items():
        cursor.execute('INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)', (k, v))

    # Seed Default Banners
    cursor.execute('SELECT COUNT(*) FROM homepage_banners')
    if cursor.fetchone()[0] == 0:
        cursor.execute('''
        INSERT INTO homepage_banners (banner_type, title, subtitle, image_url, button_text, button_link, is_active, display_order)
        VALUES 
        ('hero', 'LEVEL UP YOUR GAME', 'Premium Gaming Gear & Custom PC Components for Moroccan Gamers', '/assets/hero_bg.jpg', 'Shop Now', '/shop', 1, 1),
        ('promo', 'ULTIMATE PERFORMANCE', 'Build your dream rig with real component compatibility verification.', '/PIC PRODUITS/hv3xhs_xboxps_homepage2x_3840x1400.webp', 'Build Your PC', '/pc-builder', 1, 2)
        ''')

    # Seed Categories
    categories = [
        ('Gaming Headsets', 'gaming-headsets', '/PIC PRODUITS/pro-headset-gallery-2.png', 'High fidelity spatial audio headsets for competitive gaming.'),
        ('Gaming Mice', 'gaming-mice', '/PIC PRODUITS/g502-hero-mouse-profile-left-angle-gallery-2.png', 'Ultra-lightweight and ergonomic high DPI gaming mice.'),
        ('Mechanical Keyboards', 'mechanical-keyboards', '/PIC PRODUITS/08_124c2ed9-35a7-4eef-8a06-53b081fb3625.jpg', 'Tactile RGB mechanical keyboards with premium switches.'),
        ('Gaming Microphones', 'gaming-microphones', '/PIC PRODUITS/yeti-3qtr-left-angle-blackout-gallery-4.png', 'Studio-quality USB and XLR microphones for streaming.'),
        ('Gaming Chairs', 'gaming-chairs', '/PIC PRODUITS/iskur-v2-newgen-blackgreen-500x500.png', 'Ergonomic lumbar support gaming chairs for marathon sessions.'),
        ('Controllers & Wheels', 'controllers-wheels', '/PIC PRODUITS/g923-ps4-badge-gallery-new-1.png', 'Pro esports gamepads, force feedback racing wheels & shifters.'),
        ('Webcams & Streaming', 'webcams-streaming', '/PIC PRODUITS/c920s-gallery-2.png', '1080p 60fps webcams and keylights for content creators.'),
        ('Gaming Monitors', 'gaming-monitors', '/PIC PRODUITS/f77053d2660675ed74cd58f415dc286d.jpg', 'High refresh rate 240Hz 1ms OLED and IPS gaming monitors.'),
        ('CPUs', 'cpus', '/PIC PRODUITS/3_357a6ada-b0fb-491e-a2f6-401d48f3a25e.png', 'Latest Intel Core & AMD Ryzen processors.'),
        ('Graphics Cards', 'graphics-cards', '/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg', 'NVIDIA GeForce RTX 40-Series & AMD Radeon GPUs.'),
        ('Motherboards', 'motherboards', '/PIC PRODUITS/fcb2672aec8421fd55a3927a49c93dcf_ae19ad03-e2ff-4d20-8dd0-a654f3aa1aae.jpg', 'High performance Intel Z790 & AMD AM5 Motherboards.'),
        ('RAM', 'ram', '/PIC PRODUITS/5_9_fa5d4e16-a769-4a78-9f9d-75ff08f6c47c.jpg', 'DDR4 and DDR5 high speed RGB RAM kits.'),
        ('Storage', 'storage', '/PIC PRODUITS/1_fb85594d-8443-476d-bcef-c6fc2e3ddd20.jpg', 'Gen4 PCIe NVMe SSDs and high capacity HDDs.'),
        ('Power Supplies', 'power-supplies', '/PIC PRODUITS/R82HE_C01ULTRA_4a1ee1b8-4ba7-40e8-9e65-832eefa15f8b.jpg', '80 Plus Gold & Platinum modular power supplies.'),
        ('PC Cases', 'pc-cases', '/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg', 'Airflow optimized tempered glass PC chassis.'),
        ('CPU Coolers', 'cpu-coolers', '/PIC PRODUITS/R82HE_C01ULTRA_4a1ee1b8-4ba7-40e8-9e65-832eefa15f8b.jpg', 'AIO Liquid Coolers and high performance Air Coolers.'),
        ('Prebuilt Gaming PCs', 'prebuilt-pcs', '/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg', 'Custom tuned, plug and play high end gaming PCs.')
    ]

    for name, slug, img, desc in categories:
        cursor.execute('''
        INSERT OR IGNORE INTO categories (name, slug, image, description)
        VALUES (?, ?, ?, ?)
        ''', (name, slug, img, desc))

    # Seed Brands
    brands = ['Logitech G', 'Razer', 'Corsair', 'HyperX', 'ASUS ROG', 'MSI', 'Gigabyte', 'NVIDIA', 'AMD', 'Intel', 'NZXT', 'Samsung', 'Lian Li', 'Elgato']
    for b in brands:
        cursor.execute('INSERT OR IGNORE INTO brands (name, logo) VALUES (?, ?)', (b, ''))

    # Helper maps for seeding products
    cursor.execute("SELECT id, name FROM categories")
    cat_map = {row['name']: row['id'] for row in cursor.fetchall()}
    cursor.execute("SELECT id, name FROM brands")
    brand_map = {row['name']: row['id'] for row in cursor.fetchall()}

    # Products List using actual local product images
    raw_products = [
        # Peripheral Gear
        ("Logitech G502 HERO High Performance Gaming Mouse", "logitech-g502-hero", "Gaming Mice", "Logitech G", 599.0, 799.0, 25, 25, "LOGI-G502-HERO", "HERO 25K Sensor, 11 Programmable Buttons, Adjustable Weights, LIGHTSYNC RGB.", 1, 1, 0, 1, "/PIC PRODUITS/g502-hero-mouse-profile-left-angle-gallery-2.png"),
        ("Logitech PRO X SUPERLIGHT 2 Wireless Mouse - Black", "logitech-pro-x-superlight-2-black", "Gaming Mice", "Logitech G", 1899.0, 2199.0, 14, 15, "LOGI-PROX-SL2-BLK", "60g ultra lightweight wireless gaming mouse with HERO 2 sensor and LIGHTFORCE hybrid switches.", 1, 1, 1, 0, "/PIC PRODUITS/pro-x-superlight-2-dex-mouse-profile-left-angle-black-gallery-4-2-award.png"),
        ("Logitech PRO X SUPERLIGHT 2 SE Red", "logitech-pro-x-superlight-2-red", "Gaming Mice", "Logitech G", 1999.0, 2299.0, 13, 12, "LOGI-PROX-SL2-RED", "Special Edition Crimson Red ultra-lightweight esports gaming mouse.", 0, 1, 1, 1, "/PIC PRODUITS/pro-x-superlight-2-se-red-profile-left-angle-gallery-4.png"),
        ("Logitech G403 HERO Wired Gaming Mouse", "logitech-g403-hero", "Gaming Mice", "Logitech G", 499.0, 649.0, 23, 18, "LOGI-G403-HERO", "Ergonomic gaming mouse with HERO 25K sensor and rubber side grips.", 0, 0, 0, 0, "/PIC PRODUITS/g403-wired-gallery-2-nb.png"),
        
        ("Logitech PRO X 2 LIGHTSPEED Wireless Gaming Headset", "logitech-pro-x-2-lightspeed", "Gaming Headsets", "Logitech G", 2699.0, 2999.0, 10, 8, "LOGI-PROX2-LS", "50mm Graphene drivers, up to 50 hours battery, DTS Headphone:X 2.0 surround sound.", 1, 1, 1, 1, "/PIC PRODUITS/pro-headset-gallery-2.png"),
        ("Logitech G733 LIGHTSPEED Wireless RGB Headset - Lilac", "logitech-g733-lilac", "Gaming Headsets", "Logitech G", 1599.0, 1899.0, 16, 10, "LOGI-G733-LILAC", "LIGHTSPEED wireless audio, reversible suspension headband, dual-zone LIGHTSYNC RGB.", 1, 0, 0, 1, "/PIC PRODUITS/g733-lilac-gallery-2.png"),
        ("Logitech G535 Wireless Gaming Headset", "logitech-g535-wireless", "Gaming Headsets", "Logitech G", 1199.0, 1499.0, 20, 14, "LOGI-G535-WL", "Lightweight 236g wireless headset with 33-hour battery life and flip-to-mute mic.", 0, 0, 0, 0, "/PIC PRODUITS/g535-wireless-gallery-2.png"),
        ("Logitech G432 7.1 Surround Sound Gaming Headset", "logitech-g432-headset", "Gaming Headsets", "Logitech G", 649.0, 799.0, 19, 20, "LOGI-G432-71", "50mm audio drivers with DTS Headphone:X 2.0 surround sound for PC and Consoles.", 0, 0, 0, 0, "/PIC PRODUITS/g432-3qtr-back-right-angle-gallery-3.png"),

        ("Blue Yeti USB Microphone - Blackout Edition", "blue-yeti-usb-mic-black", "Gaming Microphones", "Logitech G", 1399.0, 1699.0, 18, 12, "BLUE-YETI-BLK", "Tri-capsule array, 4 pickup patterns, zero-latency headphone output, plug-and-play.", 1, 1, 0, 1, "/PIC PRODUITS/yeti-3qtr-left-angle-blackout-gallery-4.png"),
        ("Yeti GX Premium RGB Gaming Microphone", "yeti-gx-rgb-mic-white", "Gaming Microphones", "Logitech G", 1799.0, 2099.0, 14, 8, "LOGI-YETI-GX-WHT", "Dynamic capsule designed for gamers, Smart Audio Lock, LIGHTSYNC RGB lighting.", 0, 1, 1, 0, "/PIC PRODUITS/yeti-gx-3qtr-front-angle-white-gallery-4.png"),

        ("Razer Iskur V2 Gaming Chair - Black/Green", "razer-iskur-v2-blackgreen", "Gaming Chairs", "Razer", 5499.0, 6299.0, 13, 5, "RAZ-ISKUR-V2-BG", "Adaptive lumbar support system, high-density foam cushions, 4D armrests, EPU leather.", 1, 1, 1, 1, "/PIC PRODUITS/iskur-v2-newgen-blackgreen-500x500.png"),
        ("Razer Enki Premium Gaming Chair - Black", "razer-enki-black", "Gaming Chairs", "Razer", 4499.0, 4999.0, 10, 6, "RAZ-ENKI-BLK", "All-day comfort with built-in lumbar arch and 110-degree extended shoulder arches.", 0, 0, 0, 0, "/PIC PRODUITS/enki-black-500x500.png"),

        ("Logitech G923 TRUEFORCE Racing Wheel for PS5 & PC", "logitech-g923-racing-wheel", "Controllers & Wheels", "Logitech G", 4399.0, 4999.0, 12, 7, "LOGI-G923-PS", "TRUEFORCE high-definition force feedback, dual-clutch launch assist, progressive brake pedal.", 1, 1, 0, 1, "/PIC PRODUITS/g923-ps4-badge-gallery-new-1.png"),
        ("Razer Wolverine V3 Pro Wireless Esports Controller", "razer-wolverine-v3-pro", "Controllers & Wheels", "Razer", 2499.0, 2899.0, 14, 9, "RAZ-WOLV-V3-PRO", "6 remappable buttons, Hall Effect anti-drift thumbsticks, Razer HyperSpeed Wireless.", 1, 1, 1, 0, "/PIC PRODUITS/wolverine-v3-pro-500x500.png"),

        ("Logitech C920s HD Pro Webcam with Privacy Shutter", "logitech-c920s-pro-webcam", "Webcams & Streaming", "Logitech G", 899.0, 1099.0, 18, 15, "LOGI-C920S-PRO", "Full HD 1080p video calling at 30fps with stereo audio and automatic light correction.", 0, 1, 0, 1, "/PIC PRODUITS/c920s-gallery-2.png"),
        ("Logitech MX Brio Ultra HD 4K Webcam", "logitech-mx-brio-4k", "Webcams & Streaming", "Logitech G", 2299.0, 2599.0, 11, 6, "LOGI-MX-BRIO-4K", "4K resolution with AI image enhancement, dual beamforming mics and USB-C speed.", 1, 0, 1, 0, "/PIC PRODUITS/mx-brio-3qtr-front-right-pale-gray.png"),

        # PC Components (For PC Builder & Standalone Shop)
        ("AMD Ryzen 7 7800X3D Gaming Processor", "amd-ryzen-7-7800x3d", "CPUs", "AMD", 4899.0, 5399.0, 9, 12, "CPU-AMD-7800X3D", "The world's best gaming CPU. 8 Cores, 16 Threads, 104MB 3D V-Cache, AM5 Socket.", 1, 1, 1, 1, "/PIC PRODUITS/3_357a6ada-b0fb-491e-a2f6-401d48f3a25e.png"),
        ("Intel Core i7-14700K 20-Core Processor", "intel-core-i7-14700k", "CPUs", "Intel", 4599.0, 4999.0, 8, 10, "CPU-INT-14700K", "20 Cores (8P + 12E), 28 Threads, up to 5.6 GHz, LGA1700 Socket.", 1, 1, 0, 0, "/PIC PRODUITS/3_357a6ada-b0fb-491e-a2f6-401d48f3a25e.png"),

        ("ASUS ROG Strix RTX 4080 Super OC 16GB", "asus-rog-strix-rtx-4080-super", "Graphics Cards", "ASUS ROG", 14999.0, 16499.0, 9, 5, "GPU-ASUS-4080S", "NVIDIA Ada Lovelace architecture, 16GB GDDR6X, Axial-tech fans, 357mm length.", 1, 1, 1, 1, "/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg"),
        ("MSI GeForce RTX 4070 Ti Super 16GB Shadow", "msi-rtx-4070-ti-super", "Graphics Cards", "MSI", 10499.0, 11499.0, 9, 7, "GPU-MSI-4070TIS", "16GB GDDR6X VRAM, DLSS 3.5 frame generation, TORX Fan 5.0, 308mm length.", 0, 1, 0, 1, "/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg"),

        ("ASUS ROG Strix B650-E Gaming WiFi AM5 Motherboard", "asus-rog-strix-b650-e", "Motherboards", "ASUS ROG", 3299.0, 3699.0, 11, 8, "MOBO-ASUS-B650E", "Socket AM5, DDR5 memory support, PCIe 5.0 M.2 slot, WiFi 6E, ATX Form Factor.", 1, 0, 1, 0, "/PIC PRODUITS/fcb2672aec8421fd55a3927a49c93dcf_ae19ad03-e2ff-4d20-8dd0-a654f3aa1aae.jpg"),
        ("MSI MAG Z790 Tomahawk WiFi LGA1700 Motherboard", "msi-mag-z790-tomahawk", "Motherboards", "MSI", 3199.0, 3499.0, 9, 6, "MOBO-MSI-Z790", "LGA1700 socket for 13th & 14th Gen Intel, DDR5 7200+ MHz, ATX Form Factor.", 0, 0, 0, 0, "/PIC PRODUITS/fcb2672aec8421fd55a3927a49c93dcf_ae19ad03-e2ff-4d20-8dd0-a654f3aa1aae.jpg"),

        ("Corsair Vengeance RGB 32GB (2x16GB) DDR5 6000MHz", "corsair-vengeance-rgb-ddr5-32gb", "RAM", "Corsair", 1699.0, 1899.0, 11, 15, "RAM-COR-DDR5-32G", "DDR5 6000MHz CL30 dual channel kit with dynamic ten-zone RGB lighting.", 1, 1, 0, 1, "/PIC PRODUITS/5_9_fa5d4e16-a769-4a78-9f9d-75ff08f6c47c.jpg"),

        ("Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD", "samsung-990-pro-2tb", "Storage", "Samsung", 2199.0, 2499.0, 12, 14, "SSD-SAM-990PRO-2T", "Read speeds up to 7450 MB/s, write speeds up to 6900 MB/s, M.2 NVMe Gen4.", 1, 1, 1, 0, "/PIC PRODUITS/1_fb85594d-8443-476d-bcef-c6fc2e3ddd20.jpg"),

        ("Corsair RM850x 850W 80 Plus Gold Fully Modular PSU", "corsair-rm850x-psu", "Power Supplies", "Corsair", 1599.0, 1799.0, 11, 10, "PSU-COR-RM850X", "850 Watt 80 PLUS Gold certified ATX power supply with zero RPM fan mode.", 1, 0, 0, 0, "/PIC PRODUITS/R82HE_C01ULTRA_4a1ee1b8-4ba7-40e8-9e65-832eefa15f8b.jpg"),

        ("NZXT H9 Flow Dual-Chamber ATX Mid-Tower Case", "nzxt-h9-flow-black", "PC Cases", "NZXT", 1999.0, 2299.0, 13, 9, "CASE-NZXT-H9F", "Seamless glass panoramic view chassis, fits up to 360mm radiators and 435mm GPUs.", 1, 1, 1, 1, "/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg"),

        ("NZXT Kraken Elite 360 RGB AIO Liquid CPU Cooler", "nzxt-kraken-elite-360-rgb", "CPU Coolers", "NZXT", 2999.0, 3399.0, 12, 6, "COOL-NZXT-360", "360mm radiator, custom 2.36\" IPS LCD screen display, fits AM5 and LGA1700 sockets.", 1, 1, 1, 0, "/PIC PRODUITS/R82HE_C01ULTRA_4a1ee1b8-4ba7-40e8-9e65-832eefa15f8b.jpg"),

        # Prebuilt Gaming PC
        ("GAMING HUB Apex Beast - Ryzen 7 7800X3D + RTX 4080 Super", "gaming-hub-apex-beast-pc", "Prebuilt Gaming PCs", "ASUS ROG", 26999.0, 29999.0, 10, 4, "PC-GH-APEX-01", "Ultimate Esports Gaming Rig: AMD Ryzen 7 7800X3D, RTX 4080 Super 16GB, 32GB DDR5 6000MHz, 2TB Gen4 NVMe, NZXT H9 Flow.", 1, 1, 1, 1, "/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg")
    ]

    for p in raw_products:
        name, slug, cat_name, brand_name, price, old_price, discount, stock, sku, desc, is_feat, is_best, is_new, is_spec, img = p
        cat_id = cat_map.get(cat_name, 1)
        brand_id = brand_map.get(brand_name, 1)
        
        cursor.execute("SELECT id FROM products WHERE sku = ?", (sku,))
        existing = cursor.fetchone()
        if not existing:
            cursor.execute('''
            INSERT INTO products (name, slug, category_id, brand_id, price, old_price, discount, stock, min_stock_alert, sku, description, short_description, is_featured, is_bestseller, is_new_arrival, is_special_offer, is_published)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            ''', (name, slug, cat_id, brand_id, price, old_price, discount, stock, 3, sku, desc, desc, is_feat, is_best, is_new, is_spec))
            product_id = cursor.lastrowid
            
            cursor.execute('''
            INSERT INTO product_images (product_id, image_url, is_primary)
            VALUES (?, ?, 1)
            ''', (product_id, img))
            
            # Specs seed
            cursor.execute('INSERT INTO product_specs (product_id, spec_key, spec_value) VALUES (?, ?, ?)', (product_id, 'Brand', brand_name))
            cursor.execute('INSERT INTO product_specs (product_id, spec_key, spec_value) VALUES (?, ?, ?)', (product_id, 'Warranty', '2 Years Official Local Warranty'))
            cursor.execute('INSERT INTO product_specs (product_id, spec_key, spec_value) VALUES (?, ?, ?)', (product_id, 'Stock Status', 'In Stock - Casablanca Hub'))

    # Seed PC Component Specs for Compatibility Engine
    # 1. AMD Ryzen 7 7800X3D
    cursor.execute("SELECT id FROM products WHERE sku = 'CPU-AMD-7800X3D'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, socket, tdp_wattage) VALUES (?, 'CPU', 'AM5', 120)", (row['id'],))

    # 2. Intel i7-14700K
    cursor.execute("SELECT id FROM products WHERE sku = 'CPU-INT-14700K'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, socket, tdp_wattage) VALUES (?, 'CPU', 'LGA1700', 253)", (row['id'],))

    # 3. ASUS B650E Mobo
    cursor.execute("SELECT id FROM products WHERE sku = 'MOBO-ASUS-B650E'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, socket, ram_type, max_ram_speed, ram_slots, form_factor) VALUES (?, 'Motherboard', 'AM5', 'DDR5', 6400, 4, 'ATX')", (row['id'],))

    # 4. MSI Z790 Mobo
    cursor.execute("SELECT id FROM products WHERE sku = 'MOBO-MSI-Z790'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, socket, ram_type, max_ram_speed, ram_slots, form_factor) VALUES (?, 'Motherboard', 'LGA1700', 'DDR5', 7200, 4, 'ATX')", (row['id'],))

    # 5. Corsair DDR5 RAM
    cursor.execute("SELECT id FROM products WHERE sku = 'RAM-COR-DDR5-32G'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, ram_type, max_ram_speed) VALUES (?, 'RAM', 'DDR5', 6000)", (row['id'],))

    # 6. RTX 4080 Super GPU
    cursor.execute("SELECT id FROM products WHERE sku = 'GPU-ASUS-4080S'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, gpu_length_mm, tdp_wattage) VALUES (?, 'GPU', 357, 320)", (row['id'],))

    # 7. RTX 4070 Ti Super GPU
    cursor.execute("SELECT id FROM products WHERE sku = 'GPU-MSI-4070TIS'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, gpu_length_mm, tdp_wattage) VALUES (?, 'GPU', 308, 285)", (row['id'],))

    # 8. Corsair RM850x PSU
    cursor.execute("SELECT id FROM products WHERE sku = 'PSU-COR-RM850X'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, psu_wattage) VALUES (?, 'PSU', 850)", (row['id'],))

    # 9. NZXT H9 Case
    cursor.execute("SELECT id FROM products WHERE sku = 'CASE-NZXT-H9F'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, form_factor, case_gpu_clearance_mm, case_cooler_clearance_mm) VALUES (?, 'PC Case', 'ATX', 435, 165)", (row['id'],))

    # 10. NZXT Kraken Cooler
    cursor.execute("SELECT id FROM products WHERE sku = 'COOL-NZXT-360'")
    row = cursor.fetchone()
    if row:
        cursor.execute("INSERT OR REPLACE INTO pc_components (product_id, component_type, socket, cooler_height_mm) VALUES (?, 'CPU Cooler', 'AM5,LGA1700', 53)", (row['id'],))

    # Seed Default Compatibility Rules
    cursor.execute('SELECT COUNT(*) FROM compatibility_rules')
    if cursor.fetchone()[0] == 0:
        rules = [
            ('CPU Socket vs Motherboard Socket', 'CPU', 'Motherboard', 'socket', 'socket', 'EQUALS', 'CPU socket does not match Motherboard socket.'),
            ('Motherboard RAM Type vs RAM Module Type', 'Motherboard', 'RAM', 'ram_type', 'ram_type', 'EQUALS', 'RAM memory type (DDR4/DDR5) is incompatible with Motherboard.'),
            ('GPU Length vs PC Case GPU Clearance', 'GPU', 'PC Case', 'gpu_length_mm', 'case_gpu_clearance_mm', 'LESS_THAN_EQUAL', 'GPU physical length exceeds PC Case maximum GPU clearance.'),
            ('Motherboard Form Factor vs PC Case', 'Motherboard', 'PC Case', 'form_factor', 'form_factor', 'EQUALS', 'Motherboard form factor is not supported by PC Case.')
        ]
        for name, c1, c2, a1, a2, op, err in rules:
            cursor.execute('''
            INSERT INTO compatibility_rules (rule_name, comp1_type, comp2_type, attr1, attr2, rule_operator, error_message)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', (name, c1, c2, a1, a2, op, err))

    # Seed Sample Reviews
    cursor.execute('SELECT COUNT(*) FROM reviews')
    if cursor.fetchone()[0] == 0:
        cursor.execute("SELECT id FROM products WHERE sku = 'LOGI-G502-HERO'")
        p1 = cursor.fetchone()
        if p1:
            cursor.execute('''
            INSERT INTO reviews (product_id, user_id, customer_name, rating, comment)
            VALUES (?, 2, 'Youssef El Amrani', 5, 'Super fast 24h delivery to Casablanca! Product 100% original with official warranty. Best gaming mouse ever!')
            ''', (p1['id'],))

    conn.commit()
    conn.close()
    print("Database seeded with Moroccan gaming products, initial admin account & compatibility rules successfully.")

if __name__ == '__main__':
    init_db()
    seed_db()
