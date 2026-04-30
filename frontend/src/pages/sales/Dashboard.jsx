import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, runTransaction, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { ShoppingCart, Plus, Minus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const SalesDashboard = () => {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const { currentUser } = useAuth();

  const fetchShopStock = async () => {
    try {
      const q = query(collection(db, 'stocks'), where('location', '=', 'shop'));
      const snap = await getDocs(q);
      const stockItems = [];
      snap.forEach(doc => {
        stockItems.push({ id: doc.id, ...doc.data() });
      });
      
      const mergedProducts = stockItems.map(item => ({
        ...item,
        name: item.productId,
        price: 99.99, // mock price
      })).filter(item => item.quantity > 0);

      setProducts(mergedProducts);
    } catch (error) {
      console.error("Error fetching stock:", error);
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShopStock();
  }, []);

  const addToCart = (product) => {
    const existing = cart.find(item => item.productId === product.productId);
    if (existing) {
      if (existing.cartQuantity >= product.quantity) {
        toast.error("Cannot add more than available stock");
        return;
      }
      setCart(cart.map(item => 
        item.productId === product.productId 
          ? { ...item, cartQuantity: item.cartQuantity + 1 }
          : item
      ));
    } else {
      setCart([...cart, { ...product, cartQuantity: 1 }]);
    }
  };

  const updateQuantity = (productId, delta) => {
    setCart(cart.map(item => {
      if (item.productId === productId) {
        const newQ = item.cartQuantity + delta;
        if (newQ > item.quantity) {
          toast.error("Not enough stock");
          return item;
        }
        return { ...item, cartQuantity: newQ };
      }
      return item;
    }).filter(item => item.cartQuantity > 0));
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.productId !== productId));
  };

  const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.cartQuantity), 0);

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setProcessing(true);

    try {
      await runTransaction(db, async (transaction) => {
        // 1. Read current stock levels for all items in cart
        const stockRefs = cart.map(item => ({
          ref: doc(db, 'stocks', item.id),
          item
        }));
        
        const stockDocs = await Promise.all(stockRefs.map(s => transaction.get(s.ref)));
        
        // 2. Validate that there is enough stock for every item
        stockDocs.forEach((snap, index) => {
          const item = stockRefs[index].item;
          if (!snap.exists()) {
            throw new Error(`Product ${item.productId} not found in stock database.`);
          }
          const currentQuantity = snap.data().quantity;
          if (currentQuantity < item.cartQuantity) {
            throw new Error(`Insufficient stock for ${item.productId}. Available: ${currentQuantity}, requested: ${item.cartQuantity}`);
          }
        });

        // 3. Prepare Order document
        const orderRef = doc(collection(db, 'orders'));
        const itemsToSale = cart.map(item => ({
          productId: item.productId,
          quantity: item.cartQuantity,
          price: item.price
        }));

        transaction.set(orderRef, {
          totalAmount,
          createdBy: currentUser.uid,
          createdAt: new Date().toISOString(),
          items: itemsToSale
        });

        // 4. Update stocks and create movement records
        stockDocs.forEach((snap, index) => {
          const item = stockRefs[index].item;
          const newQuantity = snap.data().quantity - item.cartQuantity;
          
          // Update Stock record
          transaction.update(stockRefs[index].ref, {
            quantity: newQuantity,
            updatedAt: new Date().toISOString()
          });

          // Record Movement (using absolute quantity value)
          const movementRef = doc(collection(db, 'stock_movements'));
          transaction.set(movementRef, {
            type: 'sale',
            productId: item.productId,
            quantity: item.cartQuantity, // Store absolute value
            from: 'shop',
            to: 'customer',
            orderId: orderRef.id,
            createdBy: currentUser.uid,
            createdAt: new Date().toISOString()
          });
        });
      });

      toast.success("Sale completed successfully!");
      setCart([]);
      fetchShopStock(); // Refresh stock data
    } catch (error) {
      console.error(error);
      toast.error(error.message || "Failed to process sale");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 min-h-screen lg:h-[calc(100vh-8rem)]">
      {/* Products Selection */}
      <div className="lg:col-span-2 flex flex-col h-full order-2 lg:order-1">
        <h2 className="text-2xl font-bold mb-6">Shop Inventory</h2>
        <div className="flex-1 overflow-y-auto pr-2">
          {loading ? (
            <p>Loading products...</p>
          ) : products.length === 0 ? (
            <p className="text-gray-500">No products available in shop.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {products.map(product => (
                <div key={product.productId} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6 cursor-pointer hover:border-brand-orange transition-colors flex flex-col" onClick={() => addToCart(product)}>
                  <div className="h-24 md:h-32 bg-gray-100 rounded-lg mb-4 flex items-center justify-center">
                    <Package className="w-8 h-8 md:w-12 h-12 text-gray-300" />
                  </div>
                  <h3 className="font-semibold text-gray-900 truncate">{product.name}</h3>
                  <div className="flex justify-between items-end mt-auto pt-4">
                    <span className="font-bold text-brand-dark">${product.price}</span>
                    <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">{product.quantity} in stock</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Cart / POS Panel */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col h-full shadow-lg border-brand-orange border-t-4 order-1 lg:order-2">
        <div className="flex items-center space-x-2 mb-6 pb-4 border-b border-gray-100">
          <ShoppingCart className="w-6 h-6 text-brand-orange" />
          <h2 className="text-xl font-bold">Current Order</h2>
        </div>

        <div className="flex-1 overflow-y-auto mb-6">
          {cart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-gray-400">
              Cart is empty
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map(item => (
                <div key={item.productId} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1 min-w-0 pr-4">
                    <h4 className="font-medium text-sm truncate">{item.name}</h4>
                    <p className="text-sm font-bold text-gray-600">${item.price}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button onClick={() => updateQuantity(item.productId, -1)} className="p-1 rounded bg-white border shadow-sm hover:bg-gray-50">
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold">{item.cartQuantity}</span>
                    <button onClick={() => updateQuantity(item.productId, 1)} className="p-1 rounded bg-white border shadow-sm hover:bg-gray-50">
                      <Plus className="w-4 h-4" />
                    </button>
                    <button onClick={() => removeFromCart(item.productId)} className="p-1 ml-2 text-red-500 hover:bg-red-50 rounded">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 pt-4 mt-auto">
          <div className="flex justify-between items-center mb-6">
            <span className="text-lg text-gray-600">Total</span>
            <span className="text-3xl font-bold">${totalAmount.toFixed(2)}</span>
          </div>
          <button 
            onClick={handleCheckout} 
            disabled={cart.length === 0 || processing}
            className={`w-full py-4 rounded-xl font-bold text-white text-lg transition-all ${
              cart.length === 0 ? 'bg-gray-300 cursor-not-allowed' : 'bg-brand-orange hover:bg-orange-600 shadow-md'
            }`}
          >
            {processing ? 'Processing...' : 'Complete Sale'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SalesDashboard;
