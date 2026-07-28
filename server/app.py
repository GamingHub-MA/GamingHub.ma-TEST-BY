import os
import json
import sqlite3
import random
import string
from flask import Flask, request, jsonify, send_from_directory, send_file
from flask_cors import CORS

from db import get_db, init_db, seed_db
from auth import (
    hash_password, verify_password, generate_token, 
    get_current_user, admin_required, customer_required
)

# Initialize Flask App
app = Flask(__name__, static_folder='../', static_url_path='')
CORS(app)

# Initialize Database schema & default data
init_db()
seed_db()

def log_activity(action, details):
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('INSERT INTO activity_logs (action, details) VALUES (?, ?)', (action, details))
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Log Error: {e}")

# Helper: Row to Dict conversion
def dict_factory(cursor, row):
    d = {}
    for idx, col in enumerate(cursor.description):
        d[col[0]] = row[idx]
    return d

# ==========================================
# STATIC FILE SERVING
# ==========================================
@app.route('/')
def serve_index():
    return send_file(os.path.join(app.static_folder, 'index.html'))

@app.route('/assets/<path:path>')
def serve_assets(path):
    return send_from_directory(os.path.join(app.static_folder, 'assets'), path)

@app.route('/PIC PRODUITS/<path:path>')
def serve_product_pics(path):
    return send_from_directory(os.path.join(app.static_folder, 'PIC PRODUITS'), path)

# Catch-all for SPA client routing
@app.errorhandler(404)
def not_found(e):
    if request.path.startswith('/api/'):
        return jsonify({'error': 'API endpoint not found'}), 404
    return send_file(os.path.join(app.static_folder, 'index.html'))


# ==========================================
# AUTHENTICATION ENDPOINTS
# ==========================================
@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.json or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    full_name = data.get('full_name', '').strip()
    phone = data.get('phone', '').strip()
    city = data.get('city', '').strip()
    address = data.get('address', '').strip()

    if not email or not password or not full_name:
        return jsonify({'error': 'Full name, email, and password are required.'}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT id FROM users WHERE email = ?', (email,))
    if cursor.fetchone():
        conn.close()
        return jsonify({'error': 'An account with this email already exists.'}), 400

    pwd_hash = hash_password(password)
    cursor.execute('''
    INSERT INTO users (email, password_hash, full_name, phone, city, address, role)
    VALUES (?, ?, ?, ?, ?, ?, 'customer')
    ''', (email, pwd_hash, full_name, phone, city, address))
    user_id = cursor.lastrowid
    conn.commit()
    conn.close()

    token = generate_token(user_id, email, 'customer')
    log_activity('CUSTOMER_REGISTER', f"New customer registered: {email}")

    return jsonify({
        'message': 'Account created successfully',
        'token': token,
        'user': {
            'id': user_id,
            'email': email,
            'full_name': full_name,
            'phone': phone,
            'city': city,
            'address': address,
            'role': 'customer'
        }
    }), 201

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.json or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM users WHERE email = ?', (email,))
    user = cursor.fetchone()
    conn.close()

    if not user or not verify_password(password, user['password_hash']):
        return jsonify({'error': 'Invalid email or password.'}), 401

    token = generate_token(user['id'], user['email'], user['role'])
    return jsonify({
        'token': token,
        'user': {
            'id': user['id'],
            'email': user['email'],
            'full_name': user['full_name'],
            'phone': user['phone'],
            'city': user['city'],
            'address': user['address'],
            'role': user['role']
        }
    })

@app.route('/api/admin/login', methods=['POST'])
def admin_login():
    data = request.json or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if email != 'gaming.hub.ma@gmail.com':
        return jsonify({'error': 'Unauthorized admin email address.'}), 403

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM users WHERE email = ? AND role = "admin"', (email,))
    user = cursor.fetchone()
    conn.close()

    if not user or not verify_password(password, user['password_hash']):
        return jsonify({'error': 'Invalid credentials for owner admin.'}), 401

    token = generate_token(user['id'], user['email'], 'admin')
    log_activity('ADMIN_LOGIN', f"Owner Admin logged in: {email}")

    return jsonify({
        'token': token,
        'user': {
            'id': user['id'],
            'email': user['email'],
            'full_name': user['full_name'],
            'role': 'admin'
        }
    })

@app.route('/api/auth/me', methods=['GET'])
def get_me():
    user = get_current_user()
    if not user:
        return jsonify({'user': None})
    
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT id, email, full_name, phone, city, address, role FROM users WHERE id = ?', (user['user_id'],))
    db_user = cursor.fetchone()
    conn.close()
    
    if not db_user:
        return jsonify({'user': None})
    
    return jsonify({'user': dict(db_user)})

@app.route('/api/auth/update-profile', methods=['PUT'])
@customer_required
def update_profile():
    user = get_current_user()
    data = request.json or {}
    full_name = data.get('full_name', '').strip()
    phone = data.get('phone', '').strip()
    city = data.get('city', '').strip()
    address = data.get('address', '').strip()
    new_password = data.get('new_password', '').strip()

    conn = get_db()
    cursor = conn.cursor()

    if new_password:
        pwd_hash = hash_password(new_password)
        cursor.execute('''
        UPDATE users SET full_name = ?, phone = ?, city = ?, address = ?, password_hash = ?
        WHERE id = ?
        ''', (full_name, phone, city, address, pwd_hash, user['user_id']))
    else:
        cursor.execute('''
        UPDATE users SET full_name = ?, phone = ?, city = ?, address = ?
        WHERE id = ?
        ''', (full_name, phone, city, address, user['user_id']))

    conn.commit()
    conn.close()
    return jsonify({'message': 'Profile updated successfully'})


# ==========================================
# STORE & BANNERS ENDPOINTS
# ==========================================
@app.route('/api/settings', methods=['GET'])
def get_settings():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT key, value FROM store_settings')
    rows = cursor.fetchall()
    conn.close()
    settings = {r['key']: r['value'] for r in rows}
    return jsonify(settings)

@app.route('/api/banners', methods=['GET'])
def get_banners():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM homepage_banners WHERE is_active = 1 ORDER BY display_order ASC')
    rows = cursor.fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


# ==========================================
# PRODUCTS & CATALOG ENDPOINTS
# ==========================================
@app.route('/api/products', methods=['GET'])
def get_products():
    category_slug = request.args.get('category')
    brand_name = request.args.get('brand')
    search_query = request.args.get('q', '').strip()
    min_price = request.args.get('min_price', type=float)
    max_price = request.args.get('max_price', type=float)
    in_stock = request.args.get('in_stock')
    sort_by = request.args.get('sort', 'featured') # featured, newest, price_low, price_high, discount
    is_featured = request.args.get('featured')
    is_bestseller = request.args.get('bestseller')
    is_new = request.args.get('new_arrival')
    is_offer = request.args.get('special_offer')

    query = '''
    SELECT p.*, c.name as category_name, c.slug as category_slug, b.name as brand_name,
           (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image,
           COALESCE(AVG(r.rating), 5.0) as rating,
           COUNT(r.id) as review_count
    FROM products p
    JOIN categories c ON p.category_id = c.id
    JOIN brands b ON p.brand_id = b.id
    LEFT JOIN reviews r ON p.id = r.product_id
    WHERE p.is_published = 1
    '''
    params = []

    if category_slug:
        query += ' AND c.slug = ?'
        params.append(category_slug)
    if brand_name:
        query += ' AND b.name = ?'
        params.append(brand_name)
    if search_query:
        query += ' AND (p.name LIKE ? OR p.sku LIKE ? OR p.description LIKE ? OR b.name LIKE ?)'
        term = f"%{search_query}%"
        params.extend([term, term, term, term])
    if min_price is not None:
        query += ' AND p.price >= ?'
        params.append(min_price)
    if max_price is not None:
        query += ' AND p.price <= ?'
        params.append(max_price)
    if in_stock == 'true':
        query += ' AND p.stock > 0'
    if is_featured == 'true':
        query += ' AND p.is_featured = 1'
    if is_bestseller == 'true':
        query += ' AND p.is_bestseller = 1'
    if is_new == 'true':
        query += ' AND p.is_new_arrival = 1'
    if is_offer == 'true':
        query += ' AND p.is_special_offer = 1'

    query += ' GROUP BY p.id'

    # Sorting
    if sort_by == 'price_low':
        query += ' ORDER BY p.price ASC'
    elif sort_by == 'price_high':
        query += ' ORDER BY p.price DESC'
    elif sort_by == 'newest':
        query += ' ORDER BY p.created_at DESC'
    elif sort_by == 'discount':
        query += ' ORDER BY p.discount DESC'
    else:
        query += ' ORDER BY p.is_featured DESC, p.id DESC'

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()

    return jsonify([dict(r) for r in rows])

@app.route('/api/products/<identifier>', methods=['GET'])
def get_product_detail(identifier):
    conn = get_db()
    cursor = conn.cursor()
    
    if identifier.isdigit():
        cursor.execute('SELECT p.*, c.name as category_name, c.slug as category_slug, b.name as brand_name FROM products p JOIN categories c ON p.category_id = c.id JOIN brands b ON p.brand_id = b.id WHERE p.id = ?', (int(identifier),))
    else:
        cursor.execute('SELECT p.*, c.name as category_name, c.slug as category_slug, b.name as brand_name FROM products p JOIN categories c ON p.category_id = c.id JOIN brands b ON p.brand_id = b.id WHERE p.slug = ?', (identifier,))
    
    product = cursor.fetchone()
    if not product:
        conn.close()
        return jsonify({'error': 'Product not found'}), 404
        
    product_dict = dict(product)
    
    # Fetch images
    cursor.execute('SELECT image_url, is_primary FROM product_images WHERE product_id = ? ORDER BY is_primary DESC', (product_dict['id'],))
    product_dict['images'] = [dict(img) for img in cursor.fetchall()]
    
    # Specs
    cursor.execute('SELECT spec_key, spec_value FROM product_specs WHERE product_id = ?', (product_dict['id'],))
    product_dict['specs'] = [dict(s) for s in cursor.fetchall()]
    
    # Reviews
    cursor.execute('SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC', (product_dict['id'],))
    product_dict['reviews'] = [dict(r) for r in cursor.fetchall()]
    
    # Rating summary
    cursor.execute('SELECT AVG(rating) as avg_rating, COUNT(id) as count FROM reviews WHERE product_id = ?', (product_dict['id'],))
    rating_data = cursor.fetchone()
    product_dict['rating'] = rating_data['avg_rating'] if rating_data['avg_rating'] else 5.0
    product_dict['review_count'] = rating_data['count']
    
    # Related products
    cursor.execute('''
    SELECT p.id, p.name, p.slug, p.price, p.old_price, p.discount,
           (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image
    FROM products p
    WHERE p.category_id = ? AND p.id != ? AND p.is_published = 1
    LIMIT 4
    ''', (product_dict['category_id'], product_dict['id']))
    product_dict['related'] = [dict(r) for r in cursor.fetchall()]

    conn.close()
    return jsonify(product_dict)

@app.route('/api/categories', methods=['GET'])
def get_categories():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    SELECT c.*, COUNT(p.id) as product_count 
    FROM categories c 
    LEFT JOIN products p ON c.id = p.category_id AND p.is_published = 1 
    GROUP BY c.id ORDER BY c.name ASC
    ''')
    rows = cursor.fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/brands', methods=['GET'])
def get_brands():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM brands ORDER BY name ASC')
    rows = cursor.fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


# ==========================================
# REVIEWS ENDPOINT
# ==========================================
@app.route('/api/products/<int:product_id>/reviews', methods=['POST'])
@customer_required
def add_review(product_id):
    user = get_current_user()
    data = request.json or {}
    rating = data.get('rating', 5)
    comment = data.get('comment', '').strip()

    if not comment:
        return jsonify({'error': 'Review comment cannot be empty.'}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    INSERT INTO reviews (product_id, user_id, customer_name, rating, comment)
    VALUES (?, ?, ?, ?, ?)
    ''', (product_id, user['user_id'], user.get('full_name', 'Customer'), rating, comment))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Review submitted successfully!'})


# ==========================================
# WISHLIST ENDPOINTS
# ==========================================
@app.route('/api/wishlist', methods=['GET'])
@customer_required
def get_wishlist():
    user = get_current_user()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    SELECT w.id as wishlist_id, p.*, 
           (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image
    FROM wishlist_items w
    JOIN products p ON w.product_id = p.id
    WHERE w.user_id = ?
    ORDER BY w.created_at DESC
    ''', (user['user_id'],))
    rows = cursor.fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/wishlist/toggle', methods=['POST'])
@customer_required
def toggle_wishlist():
    user = get_current_user()
    data = request.json or {}
    product_id = data.get('product_id')

    if not product_id:
        return jsonify({'error': 'Product ID is required'}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT id FROM wishlist_items WHERE user_id = ? AND product_id = ?', (user['user_id'], product_id))
    existing = cursor.fetchone()

    if existing:
        cursor.execute('DELETE FROM wishlist_items WHERE id = ?', (existing['id'],))
        in_wishlist = False
    else:
        cursor.execute('INSERT INTO wishlist_items (user_id, product_id) VALUES (?, ?)', (user['user_id'], product_id))
        in_wishlist = True

    conn.commit()
    conn.close()
    return jsonify({'in_wishlist': in_wishlist, 'product_id': product_id})


# ==========================================
# CART ENDPOINTS
# ==========================================
@app.route('/api/cart', methods=['GET'])
def get_cart():
    user = get_current_user()
    session_id = request.args.get('session_id')

    conn = get_db()
    cursor = conn.cursor()

    if user:
        cursor.execute('''
        SELECT c.id as cart_id, c.quantity, c.pc_build_json, p.*,
               (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image
        FROM cart_items c
        JOIN products p ON c.product_id = p.id
        WHERE c.user_id = ?
        ''', (user['user_id'],))
    elif session_id:
        cursor.execute('''
        SELECT c.id as cart_id, c.quantity, c.pc_build_json, p.*,
               (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image
        FROM cart_items c
        JOIN products p ON c.product_id = p.id
        WHERE c.session_id = ?
        ''', (session_id,))
    else:
        return jsonify([])

    rows = cursor.fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/cart/add', methods=['POST'])
def add_to_cart():
    user = get_current_user()
    data = request.json or {}
    product_id = data.get('product_id')
    quantity = data.get('quantity', 1)
    session_id = data.get('session_id', str(uuid.uuid4()))
    pc_build_json = data.get('pc_build_json') # Optional bundled PC build data

    if not product_id:
        return jsonify({'error': 'Product ID is required'}), 400

    conn = get_db()
    cursor = conn.cursor()
    user_id = user['user_id'] if user else None

    # Check stock
    cursor.execute('SELECT stock, name FROM products WHERE id = ?', (product_id,))
    product = cursor.fetchone()
    if not product or product['stock'] < quantity:
        conn.close()
        return jsonify({'error': f'Insufficient stock for {product["name"] if product else "product"}.'}), 400

    # If PC build bundle, create distinct entry
    if pc_build_json:
        cursor.execute('''
        INSERT INTO cart_items (user_id, session_id, product_id, quantity, pc_build_json)
        VALUES (?, ?, ?, ?, ?)
        ''', (user_id, session_id, product_id, quantity, json.dumps(pc_build_json)))
    else:
        # Check existing item
        if user_id:
            cursor.execute('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND pc_build_json IS NULL', (user_id, product_id))
        else:
            cursor.execute('SELECT id, quantity FROM cart_items WHERE session_id = ? AND product_id = ? AND pc_build_json IS NULL', (session_id, product_id))
        existing = cursor.fetchone()

        if existing:
            new_qty = existing['quantity'] + quantity
            cursor.execute('UPDATE cart_items SET quantity = ? WHERE id = ?', (new_qty, existing['id']))
        else:
            cursor.execute('''
            INSERT INTO cart_items (user_id, session_id, product_id, quantity)
            VALUES (?, ?, ?, ?)
            ''', (user_id, session_id, product_id, quantity))

    conn.commit()
    conn.close()
    return jsonify({'message': 'Added to cart successfully', 'session_id': session_id})

@app.route('/api/cart/update', methods=['PUT'])
def update_cart():
    data = request.json or {}
    cart_id = data.get('cart_id')
    quantity = data.get('quantity', 1)

    if quantity <= 0:
        return remove_from_cart(cart_id)

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('UPDATE cart_items SET quantity = ? WHERE id = ?', (quantity, cart_id))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Cart updated'})

@app.route('/api/cart/remove/<int:cart_id>', methods=['DELETE'])
def remove_from_cart(cart_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM cart_items WHERE id = ?', (cart_id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Item removed from cart'})


# ==========================================
# CHECKOUT & ORDER TRACKING
# ==========================================
@app.route('/api/orders/checkout', methods=['POST'])
def checkout_order():
    user = get_current_user()
    data = request.json or {}

    customer_name = data.get('customer_name', '').strip()
    phone = data.get('phone', '').strip()
    email = data.get('email', '').strip()
    city = data.get('city', '').strip()
    address = data.get('address', '').strip()
    notes = data.get('notes', '').strip()
    items = data.get('items', [])
    session_id = data.get('session_id')

    if not customer_name or not phone or not city or not address or not items:
        return jsonify({'error': 'Please fill out all required checkout fields.'}), 400

    # Calculate Subtotal & Verify Stock
    subtotal = 0.0
    conn = get_db()
    cursor = conn.cursor()

    order_items_to_create = []

    for item in items:
        product_id = item.get('product_id')
        qty = item.get('quantity', 1)
        pc_build = item.get('pc_build_json')

        cursor.execute('SELECT id, name, price, stock FROM products WHERE id = ?', (product_id,))
        prod = cursor.fetchone()
        if not prod:
            conn.close()
            return jsonify({'error': f'Product ID {product_id} no longer exists.'}), 400
        if prod['stock'] < qty:
            conn.close()
            return jsonify({'error': f'Stock depleted for product: {prod["name"]}. Only {prod["stock"]} available.'}), 400

        item_total = prod['price'] * qty
        subtotal += item_total
        order_items_to_create.append({
            'product_id': prod['id'],
            'product_name': prod['name'],
            'price': prod['price'],
            'quantity': qty,
            'is_pc_build': 1 if pc_build else 0,
            'pc_build_details': json.dumps(pc_build) if pc_build else None
        })

    shipping = 0.0 # Free shipping promo in Morocco
    discount = 0.0
    total = subtotal + shipping - discount

    order_num = "GH-MA-" + "".join(random.choices(string.digits, k=6))
    user_id = user['user_id'] if user else None

    # Insert Order
    cursor.execute('''
    INSERT INTO orders (order_number, user_id, customer_name, phone, email, city, address, notes, subtotal, shipping, discount, total, payment_method, order_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Cash on Delivery', 'Pending')
    ''', (order_num, user_id, customer_name, phone, email, city, address, notes, subtotal, shipping, discount, total))
    
    order_id = cursor.lastrowid

    # Insert Order Items & Deduct Stock
    for item in order_items_to_create:
        cursor.execute('''
        INSERT INTO order_items (order_id, product_id, product_name, price, quantity, is_pc_build, pc_build_details)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (order_id, item['product_id'], item['product_name'], item['price'], item['quantity'], item['is_pc_build'], item['pc_build_details']))
        
        # Stock Deduction
        cursor.execute('UPDATE products SET stock = stock - ? WHERE id = ?', (item['quantity'], item['product_id']))

    # Clear user / session cart
    if user_id:
        cursor.execute('DELETE FROM cart_items WHERE user_id = ?', (user_id,))
    elif session_id:
        cursor.execute('DELETE FROM cart_items WHERE session_id = ?', (session_id,))

    conn.commit()
    conn.close()

    log_activity('NEW_ORDER', f"Order {order_num} created for {customer_name} ({total} MAD)")

    return jsonify({
        'message': 'Order placed successfully!',
        'order_number': order_num,
        'order_id': order_id,
        'total': total,
        'status': 'Pending'
    }), 201

@app.route('/api/orders/track', methods=['GET'])
def track_order():
    order_num = request.args.get('order_number', '').strip()
    phone = request.args.get('phone', '').strip()

    if not order_num or not phone:
        return jsonify({'error': 'Order Number and Phone Number are required.'}), 400

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    SELECT * FROM orders WHERE LOWER(order_number) = LOWER(?) AND (phone LIKE ? OR phone LIKE ?)
    ''', (order_num, f"%{phone}%", f"%{phone[-8:]}%"))
    order = cursor.fetchone()

    if not order:
        conn.close()
        return jsonify({'error': 'No matching order found. Please verify your order number and phone.'}), 404

    order_dict = dict(order)
    cursor.execute('SELECT * FROM order_items WHERE order_id = ?', (order_dict['id'],))
    order_dict['items'] = [dict(r) for r in cursor.fetchall()]
    conn.close()

    return jsonify(order_dict)

@app.route('/api/user/orders', methods=['GET'])
@customer_required
def get_user_orders():
    user = get_current_user()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', (user['user_id'],))
    orders = [dict(r) for r in cursor.fetchall()]

    for o in orders:
        cursor.execute('SELECT * FROM order_items WHERE order_id = ?', (o['id'],))
        o['items'] = [dict(r) for r in cursor.fetchall()]

    conn.close()
    return jsonify(orders)


# ==========================================
# PC BUILDER ENGINE & COMPATIBILITY CHECK
# ==========================================
@app.route('/api/pc-builder/components', methods=['GET'])
def get_pc_components():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    SELECT p.id, p.name, p.price, p.old_price, p.discount, p.stock, p.sku,
           c.name as category_name, b.name as brand_name,
           (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image,
           pc.component_type, pc.socket, pc.ram_type, pc.max_ram_speed, pc.ram_slots, pc.form_factor,
           pc.gpu_length_mm, pc.case_gpu_clearance_mm, pc.psu_wattage, pc.tdp_wattage, pc.cooler_height_mm, pc.case_cooler_clearance_mm
    FROM products p
    JOIN pc_components pc ON p.id = pc.product_id
    JOIN categories c ON p.category_id = c.id
    JOIN brands b ON p.brand_id = b.id
    WHERE p.is_published = 1 AND p.stock > 0
    ORDER BY p.price DESC
    ''')
    rows = cursor.fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/pc-builder/compatibility-check', methods=['POST'])
def check_compatibility():
    selected = request.json or {} # Dict mapping slot_type -> component dict
    
    cpu = selected.get('CPU')
    mobo = selected.get('Motherboard')
    ram = selected.get('RAM')
    gpu = selected.get('GPU')
    case = selected.get('PC Case')
    cooler = selected.get('CPU Cooler')
    psu = selected.get('Power Supply')

    status = 'Compatible'
    warnings = []
    errors = []
    
    # Calculate Estimated Power Consumption
    estimated_wattage = 100 # Base system draw (mobo, fans, drives)
    if cpu and cpu.get('tdp_wattage'):
        estimated_wattage += cpu.get('tdp_wattage')
    if gpu and gpu.get('tdp_wattage'):
        estimated_wattage += gpu.get('tdp_wattage')

    # Fetch dynamic compatibility rules from database
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM compatibility_rules')
    db_rules = [dict(r) for r in cursor.fetchall()]
    conn.close()

    # Rule 1: CPU Socket vs Motherboard Socket
    if cpu and mobo:
        if cpu.get('socket') and mobo.get('socket'):
            if cpu.get('socket').strip().upper() != mobo.get('socket').strip().upper():
                errors.append(f"Incompatible Sockets: CPU socket ({cpu.get('socket')}) does not fit Motherboard ({mobo.get('socket')}).")

    # Rule 2: RAM Type vs Motherboard RAM Type
    if ram and mobo:
        if ram.get('ram_type') and mobo.get('ram_type'):
            if ram.get('ram_type').strip().upper() != mobo.get('ram_type').strip().upper():
                errors.append(f"RAM Incompatibility: Motherboard requires {mobo.get('ram_type')} RAM, but selected RAM is {ram.get('ram_type')}.")

    # Rule 3: GPU Length vs PC Case Clearance
    if gpu and case:
        gpu_len = gpu.get('gpu_length_mm')
        case_clr = case.get('case_gpu_clearance_mm')
        if gpu_len and case_clr and gpu_len > case_clr:
            errors.append(f"GPU Physical Clearance: GPU length ({gpu_len}mm) exceeds PC Case maximum GPU clearance ({case_clr}mm).")

    # Rule 4: PSU Wattage Check
    if psu and psu.get('psu_wattage'):
        psu_watts = psu.get('psu_wattage')
        if psu_watts < estimated_wattage:
            errors.append(f"Power Supply Insufficient: System requires ~{estimated_wattage}W, but selected PSU is only {psu_watts}W.")
        elif psu_watts < (estimated_wattage + 100):
            warnings.append(f"PSU Headroom Low: Total draw is ~{estimated_wattage}W. Recommend a higher wattage PSU for stability.")

    # Rule 5: CPU Cooler Socket vs CPU Socket
    if cooler and cpu and cooler.get('socket') and cpu.get('socket'):
        supported_sockets = [s.strip().upper() for s in cooler.get('socket').split(',')]
        if cpu.get('socket').strip().upper() not in supported_sockets:
            errors.append(f"Cooler Socket Mismatch: Cooler supports {cooler.get('socket')}, but CPU socket is {cpu.get('socket')}.")

    if errors:
        status = 'Incompatible'
    elif warnings:
        status = 'Warning'

    return jsonify({
        'status': status,
        'is_compatible': len(errors) == 0,
        'errors': errors,
        'warnings': warnings,
        'estimated_wattage': estimated_wattage
    })

@app.route('/api/pc-builder/saved', methods=['GET', 'POST'])
@customer_required
def handle_saved_builds():
    user = get_current_user()
    conn = get_db()
    cursor = conn.cursor()

    if request.method == 'GET':
        cursor.execute('SELECT * FROM saved_pc_builds WHERE user_id = ? ORDER BY created_at DESC', (user['user_id'],))
        builds = [dict(r) for r in cursor.fetchall()]
        for b in builds:
            b['components'] = json.loads(b['components_json'])
        conn.close()
        return jsonify(builds)

    if request.method == 'POST':
        data = request.json or {}
        build_name = data.get('build_name', 'My Gaming Rig').strip()
        components = data.get('components', {})
        total_price = data.get('total_price', 0.0)
        estimated_wattage = data.get('estimated_wattage', 0)
        is_compatible = 1 if data.get('is_compatible', True) else 0

        cursor.execute('''
        INSERT INTO saved_pc_builds (user_id, build_name, components_json, total_price, estimated_wattage, is_compatible)
        VALUES (?, ?, ?, ?, ?, ?)
        ''', (user['user_id'], build_name, json.dumps(components), total_price, estimated_wattage, is_compatible))
        
        conn.commit()
        conn.close()
        return jsonify({'message': 'PC Build saved to your account!'})


# ==========================================
# OWNER ADMIN DASHBOARD & CMS ENDPOINTS
# ==========================================
@app.route('/api/admin/dashboard', methods=['GET'])
@admin_required
def admin_dashboard_overview():
    conn = get_db()
    cursor = conn.cursor()

    # Total Revenue
    cursor.execute("SELECT COALESCE(SUM(total), 0) as rev FROM orders WHERE order_status != 'Cancelled'")
    revenue = cursor.fetchone()['rev']

    # Total Orders
    cursor.execute("SELECT COUNT(id) as total FROM orders")
    total_orders = cursor.fetchone()['total']

    # Pending Orders
    cursor.execute("SELECT COUNT(id) as total FROM orders WHERE order_status = 'Pending'")
    pending_orders = cursor.fetchone()['total']

    # Delivered Orders
    cursor.execute("SELECT COUNT(id) as total FROM orders WHERE order_status = 'Delivered'")
    delivered_orders = cursor.fetchone()['total']

    # Total Products
    cursor.execute("SELECT COUNT(id) as total FROM products")
    total_products = cursor.fetchone()['total']

    # Low Stock Products
    cursor.execute("SELECT COUNT(id) as total FROM products WHERE stock <= min_stock_alert")
    low_stock = cursor.fetchone()['total']

    # Total Customers
    cursor.execute("SELECT COUNT(id) as total FROM users WHERE role = 'customer'")
    total_customers = cursor.fetchone()['total']

    # Recent Orders
    cursor.execute("SELECT * FROM orders ORDER BY created_at DESC LIMIT 6")
    recent_orders = [dict(r) for r in cursor.fetchall()]

    # Best Selling Products
    cursor.execute('''
    SELECT oi.product_name, SUM(oi.quantity) as total_sold, SUM(oi.price * oi.quantity) as total_revenue
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE o.order_status != 'Cancelled'
    GROUP BY oi.product_id
    ORDER BY total_sold DESC LIMIT 5
    ''')
    best_sellers = [dict(r) for r in cursor.fetchall()]

    conn.close()

    return jsonify({
        'revenue': revenue,
        'total_orders': total_orders,
        'pending_orders': pending_orders,
        'delivered_orders': delivered_orders,
        'total_products': total_products,
        'low_stock_products': low_stock,
        'total_customers': total_customers,
        'recent_orders': recent_orders,
        'best_sellers': best_sellers
    })

# Admin Products CRUD
@app.route('/api/admin/products', methods=['GET', 'POST'])
@admin_required
def admin_products():
    conn = get_db()
    cursor = conn.cursor()

    if request.method == 'GET':
        cursor.execute('''
        SELECT p.*, c.name as category_name, b.name as brand_name,
               (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image
        FROM products p
        JOIN categories c ON p.category_id = c.id
        JOIN brands b ON p.brand_id = b.id
        ORDER BY p.id DESC
        ''')
        rows = [dict(r) for r in cursor.fetchall()]
        conn.close()
        return jsonify(rows)

    if request.method == 'POST':
        data = request.json or {}
        name = data.get('name', '').strip()
        category_id = data.get('category_id')
        brand_id = data.get('brand_id')
        price = float(data.get('price', 0))
        old_price = float(data.get('old_price', 0)) if data.get('old_price') else None
        discount = int(data.get('discount', 0))
        stock = int(data.get('stock', 10))
        sku = data.get('sku', '').strip() or ("SKU-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=8)))
        description = data.get('description', '')
        image_url = data.get('image_url', '/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg')
        is_featured = 1 if data.get('is_featured') else 0
        is_bestseller = 1 if data.get('is_bestseller') else 0
        is_new_arrival = 1 if data.get('is_new_arrival') else 0
        is_special_offer = 1 if data.get('is_special_offer') else 0

        slug = name.lower().replace(' ', '-').replace('/', '-') + "-" + "".join(random.choices(string.digits, k=4))

        cursor.execute('''
        INSERT INTO products (name, slug, category_id, brand_id, price, old_price, discount, stock, sku, description, short_description, is_featured, is_bestseller, is_new_arrival, is_special_offer, is_published)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        ''', (name, slug, category_id, brand_id, price, old_price, discount, stock, sku, description, description, is_featured, is_bestseller, is_new_arrival, is_special_offer))
        
        product_id = cursor.lastrowid
        cursor.execute('INSERT INTO product_images (product_id, image_url, is_primary) VALUES (?, ?, 1)', (product_id, image_url))
        
        conn.commit()
        conn.close()
        log_activity('PRODUCT_CREATE', f"Owner created product: {name} (SKU: {sku})")

        return jsonify({'message': 'Product created successfully!', 'product_id': product_id}), 201

@app.route('/api/admin/products/<int:product_id>', methods=['PUT', 'DELETE'])
@admin_required
def admin_product_detail(product_id):
    conn = get_db()
    cursor = conn.cursor()

    if request.method == 'DELETE':
        cursor.execute('DELETE FROM products WHERE id = ?', (product_id,))
        conn.commit()
        conn.close()
        log_activity('PRODUCT_DELETE', f"Owner deleted product ID: {product_id}")
        return jsonify({'message': 'Product deleted successfully'})

    if request.method == 'PUT':
        data = request.json or {}
        cursor.execute('''
        UPDATE products SET
            name = ?, price = ?, old_price = ?, discount = ?, stock = ?, category_id = ?, brand_id = ?,
            sku = ?, description = ?, is_featured = ?, is_bestseller = ?, is_new_arrival = ?, is_special_offer = ?, is_published = ?
        WHERE id = ?
        ''', (
            data.get('name'), data.get('price'), data.get('old_price'), data.get('discount', 0),
            data.get('stock', 0), data.get('category_id'), data.get('brand_id'), data.get('sku'),
            data.get('description'), 1 if data.get('is_featured') else 0, 1 if data.get('is_bestseller') else 0,
            1 if data.get('is_new_arrival') else 0, 1 if data.get('is_special_offer') else 0,
            1 if data.get('is_published', True) else 0, product_id
        ))

        if data.get('image_url'):
            cursor.execute('UPDATE product_images SET image_url = ? WHERE product_id = ? AND is_primary = 1', (data.get('image_url'), product_id))

        conn.commit()
        conn.close()
        log_activity('PRODUCT_UPDATE', f"Owner updated product ID: {product_id}")
        return jsonify({'message': 'Product updated successfully'})

# Admin Category CRUD
@app.route('/api/admin/categories', methods=['POST', 'PUT', 'DELETE'])
@admin_required
def admin_category_management():
    data = request.json or {}
    conn = get_db()
    cursor = conn.cursor()

    if request.method == 'POST':
        name = data.get('name', '').strip()
        slug = name.lower().replace(' ', '-')
        image = data.get('image', '/PIC PRODUITS/1_238bc22f-3ca2-4b52-a194-5462552d11e2.jpg')
        description = data.get('description', '')

        cursor.execute('INSERT INTO categories (name, slug, image, description) VALUES (?, ?, ?, ?)', (name, slug, image, description))
        conn.commit()
        conn.close()
        return jsonify({'message': 'Category created'})

    if request.method == 'DELETE':
        cat_id = data.get('category_id')
        cursor.execute('DELETE FROM categories WHERE id = ?', (cat_id,))
        conn.commit()
        conn.close()
        return jsonify({'message': 'Category deleted'})

# Admin Order Management
@app.route('/api/admin/orders', methods=['GET', 'PUT'])
@admin_required
def admin_orders():
    conn = get_db()
    cursor = conn.cursor()

    if request.method == 'GET':
        cursor.execute('SELECT * FROM orders ORDER BY created_at DESC')
        orders = [dict(r) for r in cursor.fetchall()]
        for o in orders:
            cursor.execute('SELECT * FROM order_items WHERE order_id = ?', (o['id'],))
            o['items'] = [dict(r) for r in cursor.fetchall()]
        conn.close()
        return jsonify(orders)

    if request.method == 'PUT':
        data = request.json or {}
        order_id = data.get('order_id')
        new_status = data.get('order_status')

        cursor.execute('UPDATE orders SET order_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', (new_status, order_id))
        conn.commit()
        conn.close()
        log_activity('ORDER_STATUS_UPDATE', f"Owner updated Order #{order_id} status to {new_status}")
        return jsonify({'message': 'Order status updated successfully'})

# Admin PC Builder Rules Management
@app.route('/api/admin/pc-builder/rules', methods=['GET', 'POST', 'DELETE'])
@admin_required
def admin_pc_builder_rules():
    conn = get_db()
    cursor = conn.cursor()

    if request.method == 'GET':
        cursor.execute('SELECT * FROM compatibility_rules')
        rules = [dict(r) for r in cursor.fetchall()]
        conn.close()
        return jsonify(rules)

    if request.method == 'POST':
        data = request.json or {}
        cursor.execute('''
        INSERT INTO compatibility_rules (rule_name, comp1_type, comp2_type, attr1, attr2, rule_operator, error_message)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (
            data.get('rule_name'), data.get('comp1_type'), data.get('comp2_type'),
            data.get('attr1'), data.get('attr2'), data.get('rule_operator', 'EQUALS'), data.get('error_message')
        ))
        conn.commit()
        conn.close()
        log_activity('COMPATIBILITY_RULE_ADD', f"New PC compatibility rule added: {data.get('rule_name')}")
        return jsonify({'message': 'Compatibility rule created'})

    if request.method == 'DELETE':
        rule_id = request.json.get('rule_id')
        cursor.execute('DELETE FROM compatibility_rules WHERE id = ?', (rule_id,))
        conn.commit()
        conn.close()
        return jsonify({'message': 'Rule deleted'})

# Admin Banners & Content Management
@app.route('/api/admin/banners', methods=['GET', 'POST', 'DELETE'])
@admin_required
def admin_banners():
    conn = get_db()
    cursor = conn.cursor()

    if request.method == 'GET':
        cursor.execute('SELECT * FROM homepage_banners ORDER BY display_order ASC')
        banners = [dict(r) for r in cursor.fetchall()]
        conn.close()
        return jsonify(banners)

    if request.method == 'POST':
        data = request.json or {}
        cursor.execute('''
        INSERT INTO homepage_banners (banner_type, title, subtitle, image_url, button_text, button_link, is_active, display_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            data.get('banner_type', 'hero'), data.get('title'), data.get('subtitle'),
            data.get('image_url'), data.get('button_text'), data.get('button_link'),
            1 if data.get('is_active', True) else 0, int(data.get('display_order', 1))
        ))
        conn.commit()
        conn.close()
        log_activity('BANNER_ADD', f"New banner added: {data.get('title')}")
        return jsonify({'message': 'Banner added successfully'})

    if request.method == 'DELETE':
        banner_id = request.json.get('banner_id')
        cursor.execute('DELETE FROM homepage_banners WHERE id = ?', (banner_id,))
        conn.commit()
        conn.close()
        return jsonify({'message': 'Banner deleted'})

# Admin Store Settings Update
@app.route('/api/admin/settings', methods=['PUT'])
@admin_required
def admin_settings_update():
    settings = request.json or {}
    conn = get_db()
    cursor = conn.cursor()

    for k, v in settings.items():
        cursor.execute('INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)', (k, str(v)))

    conn.commit()
    conn.close()
    log_activity('SETTINGS_UPDATE', "Owner updated store configuration settings")
    return jsonify({'message': 'Store settings saved successfully'})

# Admin Customers List
@app.route('/api/admin/customers', methods=['GET'])
@admin_required
def admin_customers():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
    SELECT u.id, u.email, u.full_name, u.phone, u.city, u.address, u.created_at,
           COUNT(o.id) as total_orders, COALESCE(SUM(o.total), 0) as total_spent
    FROM users u
    LEFT JOIN orders o ON u.id = o.user_id AND o.order_status != 'Cancelled'
    WHERE u.role = 'customer'
    GROUP BY u.id
    ORDER BY u.created_at DESC
    ''')
    customers = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(customers)

# Admin Activity Audit Log
@app.route('/api/admin/logs', methods=['GET'])
@admin_required
def admin_activity_logs():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 50')
    logs = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return jsonify(logs)


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 8000))
    print(f"GAMING HUB MA Backend running on http://localhost:{port}")
    app.run(host='0.0.0.0', port=port, debug=True)
