import { useEffect, useState } from 'react';
import { api } from './api.js';

const money = n => '₹' + n.toLocaleString('en-IN');
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

export default function App() {
  const [view, setView] = useState('shop');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState(() => load('cart', {}));
  const [auth, setAuth] = useState(() => load('auth', null));
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null);

  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart]);
  useEffect(() => localStorage.setItem('auth', JSON.stringify(auth)), [auth]);

  const onError = e => {
    if (e.status === 401 && auth) { setAuth(null); setView('login'); }
    setMessage(e.message);
  };
  const call = (path, options) => api(path, { ...options, token: auth?.token });
  const loadOrders = () => call('/orders').then(setOrders).catch(onError);

  useEffect(() => {
    if (['shop', 'cart', 'manage'].includes(view)) api('/products').then(setProducts).catch(onError);
    if (view === 'orders' && auth) loadOrders();
  }, [view, auth]);

  const go = v => { setMessage(''); setView(v); };
  const setQty = (id, qty) => setCart(c => {
    const next = { ...c, [id]: qty };
    if (qty < 1) delete next[id];
    return next;
  });

  const lines = products.filter(p => cart[p._id]).map(p => ({ ...p, qty: cart[p._id] }));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);

  async function submitAuth(e) {
    e.preventDefault();
    const mode = e.nativeEvent.submitter.value;
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      setAuth(await api('/auth/' + mode, { method: 'POST', body }));
      go(count ? 'cart' : 'shop');
    } catch (err) { setMessage(err.message); }
  }

  async function placeOrder(e) {
    e.preventDefault();
    if (!auth) return go('login');
    const address = new FormData(e.currentTarget).get('address');
    try {
      await call('/orders', { method: 'POST', body: { address, items: lines.map(l => ({ id: l._id, qty: l.qty })) } });
      setCart({});
      setView('orders');
      setMessage('Order placed. Pay on delivery.');
    } catch (err) { onError(err); }
  }

  const setStatus = (id, status) =>
    call('/orders/' + id, { method: 'PATCH', body: { status } }).then(loadOrders).catch(onError);

  async function saveProduct(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const body = { ...data, price: Number(data.price), stock: Number(data.stock) };
    try {
      await call(editing ? '/products/' + editing._id : '/products', { method: editing ? 'PUT' : 'POST', body });
      form.reset();
      setEditing(null);
      setProducts(await api('/products'));
      setMessage('Product saved');
    } catch (err) { onError(err); }
  }
  const removeProduct = id => call('/products/' + id, { method: 'DELETE' })
    .then(() => api('/products')).then(setProducts).catch(onError);

  return (
    <>
      <header>
        <button className="brand" onClick={() => go('shop')}>Inkwell</button>
        <nav>
          <button onClick={() => go('cart')}>Cart ({count})</button>
          {auth ? <>
            <button onClick={() => go('orders')}>Orders</button>
            {auth.user.role === 'admin' && <button onClick={() => go('manage')}>Manage products</button>}
            <button onClick={() => { setAuth(null); setOrders([]); go('shop'); }}>Log out</button>
          </> : <button onClick={() => go('login')}>Log in</button>}
        </nav>
      </header>
      <main>
        {message && <p className="message" role="status">{message}</p>}

        {view === 'shop' && <>
          <h1>Things for writing by hand</h1>
          <ul className="grid">
            {products.map(p => (
              <li key={p._id}>
                <h2>{p.name}</h2>
                <p>{p.description}</p>
                <strong>{money(p.price)}</strong>
                <button className="primary" disabled={(cart[p._id] || 0) >= p.stock}
                  onClick={() => setQty(p._id, (cart[p._id] || 0) + 1)}>
                  {p.stock ? 'Add to cart' : 'Sold out'}
                </button>
              </li>
            ))}
          </ul>
        </>}

        {view === 'cart' && <>
          <h1>Your cart</h1>
          {!lines.length ? <p>Your cart is empty. Add something from the shop.</p> : <>
            {lines.map(l => (
              <div className="row" key={l._id}>
                <span>{l.name}</span>
                <span>
                  <button aria-label={'Remove one ' + l.name} onClick={() => setQty(l._id, l.qty - 1)}>−</button>
                  {l.qty}
                  <button aria-label={'Add one ' + l.name} disabled={l.qty >= l.stock}
                    onClick={() => setQty(l._id, l.qty + 1)}>+</button>
                </span>
                <strong>{money(l.price * l.qty)}</strong>
              </div>
            ))}
            <h2>Total {money(total)}</h2>
            <form onSubmit={placeOrder}>
              <label>Delivery address<textarea name="address" required /></label>
              <button className="primary">{auth ? 'Place order' : 'Log in to order'}</button>
            </form>
          </>}
        </>}

        {view === 'login' && <form onSubmit={submitAuth}>
          <h1>Log in or register</h1>
          <label>Name (new accounts only)<input name="name" autoComplete="name" /></label>
          <label>Email<input name="email" type="email" required /></label>
          <label>Password<input name="password" type="password" minLength="8" required /></label>
          <button className="primary" value="login">Log in</button>
          <button value="register">Create account</button>
        </form>}

        {view === 'manage' && auth?.user.role === 'admin' && <>
          <h1>Manage products</h1>
          <form key={editing?._id || 'new'} onSubmit={saveProduct}>
            <label>Name<input name="name" defaultValue={editing?.name} required /></label>
            <label>Description<input name="description" defaultValue={editing?.description} /></label>
            <label>Price<input name="price" type="number" min="0" defaultValue={editing?.price} required /></label>
            <label>Stock<input name="stock" type="number" min="0" step="1" defaultValue={editing?.stock} required /></label>
            <button className="primary">{editing ? 'Save changes' : 'Add product'}</button>
            {editing && <button type="button" onClick={() => setEditing(null)}>Stop editing</button>}
          </form>
          {products.map(p => (
            <div className="row" key={p._id}>
              <span>{p.name} ({p.stock} left)</span>
              <button onClick={() => setEditing(p)}>Edit</button>
              <button onClick={() => removeProduct(p._id)}>Delete</button>
            </div>
          ))}
        </>}

        {view === 'orders' && <>
          <h1>{auth?.user.role === 'admin' ? 'All orders' : 'Your orders'}</h1>
          {!orders.length && <p>No orders yet.</p>}
          {orders.map(o => (
            <article key={o._id}>
              <h2>{money(o.total)}, {o.status}</h2>
              <p>{new Date(o.createdAt).toLocaleString()}</p>
              <p>{o.items.map(i => `${i.name} × ${i.qty}`).join(', ')}</p>
              {auth?.user.role === 'admin' ? <>
                <p>{o.user?.email}: {o.address}</p>
                <select aria-label="Order status" value={o.status} disabled={o.status === 'cancelled'}
                  onChange={e => setStatus(o._id, e.target.value)}>
                  {['pending', 'shipped', 'delivered', 'cancelled'].map(s => <option key={s}>{s}</option>)}
                </select>
              </> : o.status === 'pending' &&
                <button onClick={() => setStatus(o._id, 'cancelled')}>Cancel order</button>}
            </article>
          ))}
        </>}
      </main>
    </>
  );
}
