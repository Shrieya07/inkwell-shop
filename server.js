import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Product, Order, STATUSES } from './models.js';

const { MONGO_URI, JWT_SECRET, PORT = 4000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET in .env');

const app = express();
app.use(cors());
app.use(express.json());
app.get('/', (req, res) => res.json({ status: 'Inkwell API is running', products: '/api/products' }));
const fail = (res, code, message) => res.status(code).json({ message });

const session = u => ({
  token: jwt.sign({ id: u._id, role: u.role }, JWT_SECRET, { expiresIn: '1d' }),
  user: { name: u.name, role: u.role }
});

function auth(req, res, next) {
  try {
    req.user = jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET);
    next();
  } catch { fail(res, 401, 'Please log in again'); }
}
const admin = (req, res, next) => req.user.role === 'admin' ? next() : fail(res, 403, 'Admins only');

// Authentication
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (![name, email, password].every(v => typeof v === 'string' && v.trim()) || password.length < 8)
    return fail(res, 400, 'Enter a name, email and password of 8+ characters');
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json(session(user));
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') return fail(res, 400, 'Missing credentials');
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(password, user.password))) return fail(res, 401, 'Wrong email or password');
  res.json(session(user));
});

// Products
app.get('/api/products', async (req, res) => res.json(await Product.find().sort('name')));
app.post('/api/products', auth, admin, async (req, res) => res.status(201).json(await Product.create(req.body)));
app.put('/api/products/:id', auth, admin, async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  p ? res.json(p) : fail(res, 404, 'Product not found');
});
app.delete('/api/products/:id', auth, admin, async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  res.status(204).end();
});

// Orders: prices and stock are decided here, never by the browser
const restock = items => Promise.all(items.map(i =>
  Product.updateOne({ _id: i.product }, { $inc: { stock: i.qty } })));

app.post('/api/orders', auth, async (req, res) => {
  const { items, address } = req.body ?? {};
  if (!Array.isArray(items) || !items.length || typeof address !== 'string' || !address.trim() ||
      !items.every(i => Number.isInteger(i?.qty) && i.qty > 0))
    return fail(res, 400, 'Add items and a delivery address');
  const reserved = [];
  try {
    for (const { id, qty } of items) {
      const p = await Product.findOneAndUpdate({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
      if (!p) {
        await restock(reserved);
        return fail(res, 409, 'An item is out of stock. Lower its quantity and try again.');
      }
      reserved.push({ product: p._id, name: p.name, price: p.price, qty });
    }
    const total = reserved.reduce((sum, i) => sum + i.price * i.qty, 0);
    res.status(201).json(await Order.create({ user: req.user.id, items: reserved, total, address }));
  } catch (err) {
    await restock(reserved);
    throw err;
  }
});

app.get('/api/orders', auth, async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { user: req.user.id };
  res.json(await Order.find(filter).sort('-createdAt').populate('user', 'name email'));
});

app.patch('/api/orders/:id', auth, async (req, res) => {
  const status = req.body?.status;
  const isAdmin = req.user.role === 'admin';
  if (!STATUSES.includes(status) || (!isAdmin && status !== 'cancelled')) return fail(res, 403, 'Not allowed');
  const filter = isAdmin
    ? { _id: req.params.id, status: { $ne: 'cancelled' } }
    : { _id: req.params.id, user: req.user.id, status: 'pending' };
  const order = await Order.findOneAndUpdate(filter, { status }, { new: true });
  if (!order) return fail(res, 409, 'This order can no longer be changed');
  if (status === 'cancelled') await restock(order.items);
  res.json(order);
});

app.use((err, req, res, next) => {
  if (err.code === 11000) return fail(res, 409, 'That email is already registered');
  if (['ValidationError', 'CastError'].includes(err.name)) return fail(res, 400, 'Invalid data');
  console.error(err);
  fail(res, 500, 'Server error');
});

await mongoose.connect(MONGO_URI);
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
