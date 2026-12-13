import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Product } from './models.js';

const { MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
await mongoose.connect(MONGO_URI);
if (!(await Product.exists({}))) await Product.insertMany([
  { name: 'Dotted notebook', description: 'A5, 160 pages', price: 249, stock: 30 },
  { name: 'Fountain pen', description: 'Fine steel nib', price: 699, stock: 12 },
  { name: 'Blue-black ink', description: '50 ml bottle', price: 320, stock: 20 },
  { name: 'Brass ruler', description: '15 cm, etched marks', price: 180, stock: 25 }
]);
if (!(await User.exists({ email: ADMIN_EMAIL.toLowerCase() }))) await User.create({
  name: 'Admin', email: ADMIN_EMAIL, role: 'admin', password: await bcrypt.hash(ADMIN_PASSWORD, 10)
});
console.log('Seeded');
await mongoose.disconnect();
