import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}));

export const Product = model('Product', new Schema({
  name: { type: String, required: true },
  description: String,
  price: { type: Number, required: true, min: 0 },
  stock: { type: Number, default: 0, min: 0 }
}));

export const STATUSES = ['pending', 'shipped', 'delivered', 'cancelled'];
export const Order = model('Order', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{ product: Schema.Types.ObjectId, name: String, price: Number, qty: Number }],
  total: Number,
  address: { type: String, required: true },
  status: { type: String, enum: STATUSES, default: 'pending' }
}, { timestamps: true }));
