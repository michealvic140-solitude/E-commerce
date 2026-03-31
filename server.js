const express = require('express');
const session = require('express-session');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;
const DB_PATH = path.join(__dirname, 'data.json');
const ADMIN_PASSKEY = 'RC2024';

// ── DB helpers ──────────────────────────────────────────────────────────────
function readDB() {
    try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); }
    catch { return getDefaultData(); }
}
function writeDB(data) {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}
function nextId(db) {
    db.nextId = (db.nextId || 200) + 1;
    return db.nextId;
}
function getDefaultData() {
    return {
        nextId: 200,
        users: [{
            id: 1, name: 'Admin', email: 'michaelvictor0014',
            password: 'Goodynessy1', isAdmin: true, role: 'Admin',
            status: 'Active', phone: '', address: '', dob: '',
            createdAt: new Date().toISOString()
        }],
        products: [
            { id: 2, name: 'Luxury Gold Watch', price: 85000, desc: '18K Gold plated automatic movement', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80', category: 'watches', shipping: true, visible: true },
            { id: 3, name: 'Designer Leather Bag', price: 45000, desc: 'Genuine Italian leather', image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=500&q=80', category: 'bags', shipping: true, visible: true },
            { id: 4, name: 'Diamond Necklace', price: 125000, desc: 'Certified VS1 diamonds', image: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=500&q=80', category: 'jewelry', shipping: true, visible: true },
            { id: 5, name: 'Premium Sunglasses', price: 25000, desc: 'UV400 polarized lenses', image: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=500&q=80', category: 'accessories', shipping: true, visible: true }
        ],
        orders: [], resetRequests: [], chats: [], negotiations: [],
        announcements: [{
            id: 1, title: 'Welcome to The Rejoice Collection',
            content: 'Discover our exclusive luxury items. Free shipping on orders above ₦50,000!',
            tag: 'ANNOUNCEMENT', image: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80',
            featured: true, active: true, createdAt: new Date().toISOString()
        }],
        settings: {
            bank: 'First Bank of Nigeria', accountName: 'THE REJOICE COLLECTION LTD',
            account: '0123456789',
            banner: 'ELEGANT AND LUXURY COLLECTION 2026 | Free shipping on orders Above ₦50,000'
        }
    };
}
if (!fs.existsSync(DB_PATH)) writeDB(getDefaultData());

// ── File uploads ─────────────────────────────────────────────────────────────
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(uploadsDir));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: process.env.SESSION_SECRET || 'rc-luxury-secret-2026',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 7 * 24 * 60 * 60 * 1000 }
}));

// ── Auth middleware ───────────────────────────────────────────────────────────
const requireAuth = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });
    next();
};
const requireAdmin = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ error: 'Not authenticated' });
    const db = readDB();
    const user = db.users.find(u => u.id === req.session.userId);
    if (!user?.isAdmin) return res.status(403).json({ error: 'Admin required' });
    next();
};
const safeUser = ({ password, tempPassword, ...u }) => u;

// ═══════════════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════════════
app.get('/api/auth/me', (req, res) => {
    if (!req.session.userId) return res.json({ user: null });
    const db = readDB();
    const user = db.users.find(u => u.id === req.session.userId);
    if (!user) { req.session.destroy(); return res.json({ user: null }); }
    res.json({ user: safeUser(user), requiresPasswordChange: !!req.session.requiresPasswordChange });
});

app.post('/api/auth/register', (req, res) => {
    const { fullname, username, email, dob, address, phone, password } = req.body;
    if (!fullname || !email || !password) return res.status(400).json({ error: 'Missing required fields' });
    const db = readDB();
    if (db.users.find(u => u.email === email)) return res.status(400).json({ error: 'Email already registered' });
    if (username && db.users.find(u => u.username === username)) return res.status(400).json({ error: 'Username already taken' });
    const user = {
        id: nextId(db), name: fullname, username: username || '', email, dob: dob || '', address: address || '',
        phone: phone || '', password, isAdmin: false, role: 'Regular',
        status: 'Active', createdAt: new Date().toISOString()
    };
    db.users.push(user);
    writeDB(db);
    req.session.userId = user.id;
    res.json({ success: true, user: safeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    const db = readDB();
    const user = db.users.find(u => u.email === email || u.username === email);
    if (!user || user.password !== password) return res.status(401).json({ error: 'Invalid email, username or password' });
    if (user.status === 'Banned') return res.status(403).json({ error: 'Account has been banned' });
    if (user.status === 'Frozen') return res.status(403).json({ error: 'Account is frozen. Contact support.' });
    req.session.userId = user.id;
    req.session.requiresPasswordChange = false;
    res.json({ success: true, user: safeUser(user) });
});

app.post('/api/auth/login-temp', (req, res) => {
    const { email, tempPassword } = req.body;
    const db = readDB();
    const user = db.users.find(u => u.email === email && u.tempPassword === tempPassword);
    if (!user) return res.status(401).json({ error: 'Invalid temporary credentials' });
    req.session.userId = user.id;
    req.session.requiresPasswordChange = true;
    res.json({ success: true, user: safeUser(user), requiresPasswordChange: true });
});

app.post('/api/auth/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.post('/api/auth/verify-passkey', requireAuth, (req, res) => {
    if (req.body.passkey !== ADMIN_PASSKEY) return res.status(401).json({ error: 'Invalid passkey' });
    res.json({ success: true });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const { oldPassword, newPassword } = req.body;
    if (!newPassword) return res.status(400).json({ error: 'New password required' });
    const db = readDB();
    const idx = db.users.findIndex(u => u.id === req.session.userId);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });
    const user = db.users[idx];
    if (user.password !== oldPassword && user.tempPassword !== oldPassword)
        return res.status(400).json({ error: 'Wrong current/temporary password' });
    db.users[idx].password = newPassword;
    db.users[idx].tempPassword = null;
    writeDB(db);
    req.session.requiresPasswordChange = false;
    res.json({ success: true });
});

// Password reset flow
app.post('/api/auth/reset-request', (req, res) => {
    const { email } = req.body;
    const db = readDB();
    const user = db.users.find(u => u.email === email && !u.isAdmin);
    if (!user) return res.status(404).json({ error: 'Email not found' });
    const existing = db.resetRequests.find(r => r.email === email && r.status === 'Pending');
    if (existing) return res.json({ success: true });
    db.resetRequests.push({
        id: nextId(db), userId: user.id, name: user.name, email,
        status: 'Pending', date: new Date().toLocaleDateString(), createdAt: new Date().toISOString()
    });
    writeDB(db);
    res.json({ success: true });
});

app.post('/api/auth/verify-reset', (req, res) => {
    const { email, phone, code, newPassword } = req.body;
    const db = readDB();
    const user = db.users.find(u => u.email === email);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const resetReq = db.resetRequests.find(r => r.email === email && r.code === code && r.status === 'Generated');
    if (!resetReq) return res.status(400).json({ error: 'Invalid or expired code' });
    if (user.phone !== phone) return res.status(400).json({ error: 'Security verification failed' });
    const uIdx = db.users.findIndex(u => u.id === user.id);
    db.users[uIdx].password = newPassword;
    db.users[uIdx].tempPassword = null;
    const rIdx = db.resetRequests.findIndex(r => r.code === code);
    db.resetRequests[rIdx].status = 'Used';
    writeDB(db);
    res.json({ success: true });
});

// ═══════════════════════════════════════════════════════════════════
// PROFILE
// ═══════════════════════════════════════════════════════════════════
app.put('/api/profile', requireAuth, (req, res) => {
    const db = readDB();
    const idx = db.users.findIndex(u => u.id === req.session.userId);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const { name, username, phone, address } = req.body;
    if (name) db.users[idx].name = name;
    if (username !== undefined) {
        if (username && db.users.find(u => u.username === username && u.id !== req.session.userId))
            return res.status(400).json({ error: 'Username already taken' });
        db.users[idx].username = username;
    }
    if (phone !== undefined) db.users[idx].phone = phone;
    if (address !== undefined) db.users[idx].address = address;
    writeDB(db);
    res.json(safeUser(db.users[idx]));
});

app.put('/api/profile/password', requireAuth, (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const db = readDB();
    const idx = db.users.findIndex(u => u.id === req.session.userId);
    if (db.users[idx].password !== currentPassword)
        return res.status(400).json({ error: 'Wrong current password' });
    db.users[idx].password = newPassword;
    writeDB(db);
    res.json({ success: true });
});

// ═══════════════════════════════════════════════════════════════════
// PRODUCTS
// ═══════════════════════════════════════════════════════════════════
app.get('/api/products', (req, res) => {
    const db = readDB();
    const isAdmin = req.session.userId && db.users.find(u => u.id === req.session.userId)?.isAdmin;
    res.json(isAdmin ? db.products : db.products.filter(p => p.visible !== false));
});

app.post('/api/products', requireAdmin, upload.single('image'), (req, res) => {
    const db = readDB();
    const { name, desc, price, category, imageUrl } = req.body;
    const shipping = req.body.shipping !== 'false';
    const visible = req.body.visible !== 'false';
    let image = imageUrl || '';
    if (req.file) image = `/uploads/${req.file.filename}`;
    const product = { id: nextId(db), name, desc, price: parseFloat(price), category, image, shipping, visible, createdAt: new Date().toISOString() };
    db.products.push(product);
    writeDB(db);
    res.json(product);
});

app.put('/api/products/:id', requireAdmin, upload.single('image'), (req, res) => {
    const db = readDB();
    const idx = db.products.findIndex(p => p.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const { name, desc, price, category, imageUrl } = req.body;
    if (name) db.products[idx].name = name;
    if (desc) db.products[idx].desc = desc;
    if (price) db.products[idx].price = parseFloat(price);
    if (category) db.products[idx].category = category;
    if (req.body.shipping !== undefined) db.products[idx].shipping = req.body.shipping !== 'false';
    if (req.body.visible !== undefined) db.products[idx].visible = req.body.visible !== 'false';
    if (req.file) db.products[idx].image = `/uploads/${req.file.filename}`;
    else if (imageUrl) db.products[idx].image = imageUrl;
    writeDB(db);
    res.json(db.products[idx]);
});

app.delete('/api/products/:id', requireAdmin, (req, res) => {
    const db = readDB();
    db.products = db.products.filter(p => p.id !== parseInt(req.params.id));
    writeDB(db);
    res.json({ success: true });
});

app.put('/api/products/:id/toggle-visibility', requireAdmin, (req, res) => {
    const db = readDB();
    const idx = db.products.findIndex(p => p.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    db.products[idx].visible = !db.products[idx].visible;
    writeDB(db);
    res.json(db.products[idx]);
});

app.put('/api/products/:id/toggle-stock', requireAdmin, (req, res) => {
    const db = readDB();
    const idx = db.products.findIndex(p => p.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    db.products[idx].outOfStock = !db.products[idx].outOfStock;
    writeDB(db);
    res.json(db.products[idx]);
});

// ═══════════════════════════════════════════════════════════════════
// ORDERS
// ═══════════════════════════════════════════════════════════════════
app.get('/api/orders', requireAuth, (req, res) => {
    const db = readDB();
    const user = db.users.find(u => u.id === req.session.userId);
    res.json(user?.isAdmin ? db.orders : db.orders.filter(o => o.userId === req.session.userId));
});

app.post('/api/orders', requireAuth, upload.single('screenshot'), (req, res) => {
    const db = readDB();
    const user = db.users.find(u => u.id === req.session.userId);
    if (!user) return res.status(401).json({ error: 'Not found' });
    let items = req.body.items;
    if (typeof items === 'string') try { items = JSON.parse(items); } catch { items = []; }
    let screenshot = '';
    if (req.file) screenshot = `/uploads/${req.file.filename}`;
    const order = {
        id: 'RC-' + Math.random().toString(36).substr(2, 8).toUpperCase(),
        userId: req.session.userId, userName: user.name,
        items, total: parseFloat(req.body.total),
        screenshot, status: 'Pending Payment',
        date: new Date().toLocaleDateString(), createdAt: new Date().toISOString()
    };
    db.orders.push(order);
    writeDB(db);
    res.json(order);
});

app.put('/api/orders/:id/status', requireAdmin, (req, res) => {
    const db = readDB();
    const idx = db.orders.findIndex(o => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    db.orders[idx].status = req.body.status;
    writeDB(db);
    res.json(db.orders[idx]);
});

app.put('/api/orders/:id/cancel', requireAuth, (req, res) => {
    const db = readDB();
    const idx = db.orders.findIndex(o => o.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const o = db.orders[idx];
    const user = db.users.find(u => u.id === req.session.userId);
    if (o.userId !== req.session.userId && !user?.isAdmin) return res.status(403).json({ error: 'Forbidden' });
    db.orders[idx].status = 'Cancelled';
    db.orders[idx].cancellationReason = req.body.reason || '';
    writeDB(db);
    res.json(db.orders[idx]);
});

app.put('/api/orders/:id/refund', requireAuth, upload.single('refundPhoto'), (req, res) => {
    const db = readDB();
    const idx = db.orders.findIndex(o => o.id === req.params.id && o.userId === req.session.userId);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    let refundPhoto = db.orders[idx].refundPhoto || '';
    if (req.file) refundPhoto = `/uploads/${req.file.filename}`;
    db.orders[idx].refundStatus = 'Requested';
    db.orders[idx].refundReason = req.body.reason || '';
    db.orders[idx].refundPhoto = refundPhoto;
    db.orders[idx].refundRequestDate = new Date().toISOString();
    writeDB(db);
    res.json(db.orders[idx]);
});

app.put('/api/orders/:id/readjust', requireAuth, (req, res) => {
    const db = readDB();
    const idx = db.orders.findIndex(o => o.id === req.params.id && o.userId === req.session.userId);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const { action, message } = req.body;
    if (action === 'cancel') {
        db.orders[idx].status = 'Cancelled';
        db.orders[idx].cancellationReason = 'Cancelled by customer due to out of stock item';
    } else {
        db.orders[idx].readjustMessage = message || '';
        db.orders[idx].status = 'Readjust Requested';
    }
    db.orders[idx].readjustedAt = new Date().toISOString();
    writeDB(db);
    res.json(db.orders[idx]);
});

// Refund management (admin)
app.get('/api/refunds', requireAdmin, (req, res) => {
    const db = readDB();
    res.json(db.orders.filter(o => o.refundStatus));
});

app.put('/api/refunds/:orderId', requireAdmin, (req, res) => {
    const db = readDB();
    const idx = db.orders.findIndex(o => o.id === req.params.orderId);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const { status, adminNote } = req.body;
    db.orders[idx].refundStatus = status;
    db.orders[idx].refundAdminNote = adminNote || '';
    db.orders[idx].refundRespondedAt = new Date().toISOString();
    writeDB(db);
    res.json(db.orders[idx]);
});

// ═══════════════════════════════════════════════════════════════════
// USERS (admin)
// ═══════════════════════════════════════════════════════════════════
app.get('/api/users', requireAdmin, (req, res) => {
    const db = readDB();
    res.json(db.users.filter(u => !u.isAdmin).map(safeUser));
});

app.put('/api/users/:id', requireAdmin, (req, res) => {
    const db = readDB();
    const idx = db.users.findIndex(u => u.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const { name, email, phone, address, role, status } = req.body;
    if (name) db.users[idx].name = name;
    if (email) db.users[idx].email = email;
    if (phone !== undefined) db.users[idx].phone = phone;
    if (address !== undefined) db.users[idx].address = address;
    if (role) db.users[idx].role = role;
    if (status) db.users[idx].status = status;
    writeDB(db);
    res.json(safeUser(db.users[idx]));
});

// ═══════════════════════════════════════════════════════════════════
// CHATS
// ═══════════════════════════════════════════════════════════════════
app.get('/api/chats/me', requireAuth, (req, res) => {
    const db = readDB();
    res.json(db.chats.filter(c => c.userId === req.session.userId));
});

app.get('/api/chats/all', requireAdmin, (req, res) => {
    const db = readDB();
    const userIds = [...new Set(db.chats.map(c => c.userId))];
    const grouped = userIds.map(uid => {
        const u = db.users.find(x => x.id === uid);
        const msgs = db.chats.filter(c => c.userId === uid);
        return { userId: uid, userName: u?.name || 'Unknown', messages: msgs, lastMessage: msgs[msgs.length - 1] };
    });
    res.json(grouped);
});

app.get('/api/chats/:userId', requireAdmin, (req, res) => {
    const db = readDB();
    res.json(db.chats.filter(c => c.userId === parseInt(req.params.userId)));
});

app.post('/api/chats', requireAuth, (req, res) => {
    const db = readDB();
    const user = db.users.find(u => u.id === req.session.userId);
    const { message, targetUserId } = req.body;
    const isAdmin = !!user?.isAdmin;
    const uid = isAdmin ? parseInt(targetUserId) : req.session.userId;
    const chat = {
        id: nextId(db), userId: uid,
        message: isAdmin ? `[ADMIN] ${message}` : message,
        isAdmin, time: new Date().toISOString()
    };
    db.chats.push(chat);
    // Auto-welcome: send system message on user's first message only
    if (!isAdmin) {
        const userChats = db.chats.filter(c => c.userId === uid);
        const alreadyHasWelcome = userChats.some(c => c.isSystem);
        const userSentMessages = userChats.filter(c => !c.isAdmin && !c.isSystem);
        if (userSentMessages.length === 1 && !alreadyHasWelcome) {
            db.chats.push({
                id: nextId(db), userId: uid,
                message: 'Thank you for contacting the customer support, an admin will be with you shortly',
                isAdmin: false, isSystem: true, time: new Date().toISOString()
            });
        }
    }
    writeDB(db);
    res.json(chat);
});

// ═══════════════════════════════════════════════════════════════════
// ANNOUNCEMENTS
// ═══════════════════════════════════════════════════════════════════
app.get('/api/announcements', (req, res) => {
    const db = readDB();
    res.json(db.announcements);
});

app.post('/api/announcements', requireAdmin, upload.single('image'), (req, res) => {
    const db = readDB();
    const { title, content, tag, imageUrl } = req.body;
    const featured = req.body.featured === 'true';
    const active = req.body.active !== 'false';
    let image = imageUrl || '';
    if (req.file) image = `/uploads/${req.file.filename}`;
    const a = { id: nextId(db), title, content, tag: tag || 'ANNOUNCEMENT', image, featured, active, createdAt: new Date().toISOString() };
    db.announcements.push(a);
    writeDB(db);
    res.json(a);
});

app.put('/api/announcements/:id', requireAdmin, upload.single('image'), (req, res) => {
    const db = readDB();
    const idx = db.announcements.findIndex(a => a.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const { title, content, tag, imageUrl } = req.body;
    if (title) db.announcements[idx].title = title;
    if (content) db.announcements[idx].content = content;
    if (tag) db.announcements[idx].tag = tag;
    if (req.body.featured !== undefined) db.announcements[idx].featured = req.body.featured === 'true';
    if (req.body.active !== undefined) db.announcements[idx].active = req.body.active !== 'false';
    if (req.file) db.announcements[idx].image = `/uploads/${req.file.filename}`;
    else if (imageUrl) db.announcements[idx].image = imageUrl;
    writeDB(db);
    res.json(db.announcements[idx]);
});

app.delete('/api/announcements/:id', requireAdmin, (req, res) => {
    const db = readDB();
    db.announcements = db.announcements.filter(a => a.id !== parseInt(req.params.id));
    writeDB(db);
    res.json({ success: true });
});

// ═══════════════════════════════════════════════════════════════════
// NEGOTIATIONS
// ═══════════════════════════════════════════════════════════════════
app.get('/api/negotiations', requireAuth, (req, res) => {
    const db = readDB();
    const user = db.users.find(u => u.id === req.session.userId);
    res.json(user?.isAdmin ? db.negotiations : db.negotiations.filter(n => n.userId === req.session.userId));
});

app.post('/api/negotiations', requireAuth, (req, res) => {
    const db = readDB();
    const user = db.users.find(u => u.id === req.session.userId);
    const { productId, offeredPrice, message } = req.body;
    const product = db.products.find(p => p.id === parseInt(productId));
    const n = {
        id: nextId(db), userId: req.session.userId, userName: user.name,
        productId: parseInt(productId), productName: product?.name || 'Unknown',
        originalPrice: product?.price || 0, offeredPrice: parseFloat(offeredPrice),
        message, status: 'Pending', createdAt: new Date().toISOString()
    };
    db.negotiations.push(n);
    writeDB(db);
    res.json(n);
});

app.put('/api/negotiations/:id', requireAdmin, (req, res) => {
    const db = readDB();
    const idx = db.negotiations.findIndex(n => n.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const { status, counterOffer, adminMessage } = req.body;
    if (status) db.negotiations[idx].status = status;
    if (counterOffer) db.negotiations[idx].counterOffer = parseFloat(counterOffer);
    if (adminMessage) db.negotiations[idx].adminMessage = adminMessage;
    writeDB(db);
    res.json(db.negotiations[idx]);
});

// ═══════════════════════════════════════════════════════════════════
// RESET REQUESTS (admin)
// ═══════════════════════════════════════════════════════════════════
app.get('/api/reset-requests', requireAdmin, (req, res) => {
    const db = readDB();
    res.json(db.resetRequests);
});

app.post('/api/reset-requests/:id/generate', requireAdmin, (req, res) => {
    const db = readDB();
    const idx = db.resetRequests.findIndex(r => r.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    const tempPass = Math.random().toString(36).substr(2, 8).toUpperCase();
    const code = 'RC' + Math.random().toString(36).substr(2, 6).toUpperCase();
    db.resetRequests[idx].tempPassword = tempPass;
    db.resetRequests[idx].code = code;
    db.resetRequests[idx].status = 'Generated';
    const uIdx = db.users.findIndex(u => u.id === db.resetRequests[idx].userId);
    if (uIdx !== -1) db.users[uIdx].tempPassword = tempPass;
    writeDB(db);
    res.json({ success: true, tempPassword: tempPass, code });
});

// ═══════════════════════════════════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════════════════════════════════
app.get('/api/settings', (req, res) => {
    const db = readDB();
    res.json(db.settings);
});

app.put('/api/settings', requireAdmin, (req, res) => {
    const db = readDB();
    db.settings = { ...db.settings, ...req.body };
    writeDB(db);
    res.json(db.settings);
});

// ═══════════════════════════════════════════════════════════════════
// FILE UPLOAD
// ═══════════════════════════════════════════════════════════════════
app.post('/api/upload', requireAuth, upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    res.json({ url: `/uploads/${req.file.filename}` });
});

// ── SPA fallback ──────────────────────────────────────────────────────────────
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`THE REJOICE COLLECTION running on port ${PORT}`);
});
