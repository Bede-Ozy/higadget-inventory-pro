import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, runTransaction, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { ShoppingCart, Plus, Minus, Trash2, Package, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

const SalesDashboard = () => {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState('shop');
  const [customerLocation, setCustomerLocation] = useState('');
  const [salesStats, setSalesStats] = useState({ soldCount: 0, totalRemaining: 0 });
  const { currentUser, role } = useAuth();

  const fetchStock = async (locationStr) => {
    setLoading(true);
    console.log("fetchStock called with locationStr:", locationStr, "typeof:", typeof locationStr);
    try {
      const q = query(collection(db, 'stocks'), where('location', '==', locationStr));
      const snap = await getDocs(q);
      const stockItems = [];
      snap.forEach(doc => {
        stockItems.push({ id: doc.id, ...doc.data() });
      });
      
      // Fetch product details to get real names and prices
      const productsSnap = await getDocs(collection(db, 'products'));
      const productDetails = {};
      productsSnap.forEach(doc => {
        productDetails[doc.id] = doc.data();
      });

      const mergedProducts = stockItems.map(item => {
        const details = productDetails[item.productId] || {};
          return {
            ...item,
            name: details.name || item.productId,
            price: details.sellingPrice || 0,
            costPrice: details.costPrice || 0,
          };
        });

        const totalRemaining = mergedProducts.reduce((sum, p) => sum + p.quantity, 0);
        setProducts(mergedProducts);

        // Fetch sales stats for current user
        const ordersQ = query(collection(db, 'orders'), where('createdBy', '==', currentUser.uid));
        const ordersSnap = await getDocs(ordersQ);
        let soldCount = 0;
        ordersSnap.forEach(doc => {
          doc.data().items.forEach(item => {
            soldCount += item.quantity;
          });
        });
        setSalesStats({ soldCount, totalRemaining });
    } catch (error) {
      console.error("Error fetching stock:", error);
      toast.error(`Failed to load products: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStock(selectedLocation);
  }, [selectedLocation]);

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
      setCart([...cart, { ...product, cartQuantity: 1, isFreeGift: false, customPrice: product.price, costPrice: product.costPrice }]);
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

  const toggleFreeGift = (productId) => {
    setCart(cart.map(item => 
      item.productId === productId 
        ? { ...item, isFreeGift: !item.isFreeGift }
        : item
    ));
  };

  const updateCustomPrice = (productId, price) => {
    const numPrice = parseFloat(price);
    setCart(cart.map(item => 
      item.productId === productId 
        ? { ...item, customPrice: isNaN(numPrice) ? 0 : numPrice }
        : item
    ));
  };

  const totalAmount = cart.reduce((sum, item) => sum + (item.isFreeGift ? 0 : (item.customPrice * item.cartQuantity)), 0);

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
          price: item.customPrice,
          costPrice: item.costPrice || 0,
          isFreeGift: item.isFreeGift
        }));

        transaction.set(orderRef, {
          totalAmount,
          customerLocation,
          sourceLocation: selectedLocation,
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
            from: selectedLocation,
            to: customerLocation || 'customer',
            orderId: orderRef.id,
            createdBy: currentUser.uid,
            createdAt: new Date().toISOString()
          });
        });
      });

      toast.success("Sale completed successfully!");
      setCart([]);
      setCustomerLocation('');
      fetchStock(selectedLocation); // Refresh stock data
    } catch (error) {
      console.error(error);
      toast.error(error.message || "Failed to process sale");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
      {/* KPI Section */}
      <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4 mb-2">
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center">
          <div className="bg-green-100 p-3 rounded-lg mr-4">
            <Package className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Products Sold</p>
            <p className="text-2xl font-bold text-gray-900">{salesStats.soldCount}</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center">
          <div className="bg-blue-100 p-3 rounded-lg mr-4">
            <TrendingUp className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Total Shop Inventory</p>
            <p className="text-2xl font-bold text-gray-900">{salesStats.totalRemaining}</p>
          </div>
        </div>
      </div>

      {/* Products Selection */}
      <div className="lg:col-span-2 flex flex-col h-full order-2 lg:order-1">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <h2 className="text-2xl font-bold">Inventory</h2>
          {role === 'admin' && (
            <div className="flex bg-gray-100 p-1 rounded-lg">
              <button
                onClick={() => setSelectedLocation('shop')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  selectedLocation === 'shop' ? 'bg-white shadow-sm text-brand-orange' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Shop
              </button>
              <button
                onClick={() => setSelectedLocation('warehouse')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  selectedLocation === 'warehouse' ? 'bg-white shadow-sm text-brand-orange' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Warehouse
              </button>
            </div>
          )}
        </div>
        
        <div className="flex-1 overflow-y-auto pr-2">
          {loading ? (
            <p>Loading products...</p>
          ) : products.length === 0 ? (
            <p className="text-gray-500">No products available in shop.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {products.map(product => {
                const isOutOfStock = product.quantity <= 0;
                return (
                <div 
                  key={product.productId} 
                  className={`bg-white rounded-xl shadow-sm border p-4 md:p-6 flex flex-col transition-all ${
                    isOutOfStock 
                      ? 'opacity-50 grayscale border-gray-100 cursor-not-allowed' 
                      : 'border-gray-100 cursor-pointer hover:border-brand-orange hover:shadow-md'
                  }`} 
                  onClick={() => !isOutOfStock && addToCart(product)}
                >
                  <div className={`h-24 md:h-32 rounded-lg mb-4 flex items-center justify-center ${isOutOfStock ? 'bg-gray-50' : 'bg-gray-100'}`}>
                    <Package className={`w-8 h-8 md:w-12 h-12 ${isOutOfStock ? 'text-gray-200' : 'text-gray-300'}`} />
                  </div>
                  <h3 className={`font-semibold truncate ${isOutOfStock ? 'text-gray-400' : 'text-gray-900'}`}>{product.name}</h3>
                  <div className="flex justify-between items-end mt-auto pt-4">
                    <span className={`font-bold ${isOutOfStock ? 'text-gray-400' : 'text-brand-dark'}`}>${product.price}</span>
                    <div className="flex flex-col items-end">
                      {!isOutOfStock && product.quantity <= 5 && (
                        <span className="text-[10px] font-bold text-red-600 animate-pulse mb-1">LOW STOCK ALERT</span>
                      )}
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                        isOutOfStock ? 'bg-gray-100 text-gray-400' : 
                        product.quantity <= 5 ? 'bg-red-100 text-red-700 ring-1 ring-red-200' : 'bg-green-100 text-green-700 ring-1 ring-green-200'
                      }`}>
                        {isOutOfStock ? 'Out of Stock' : `${product.quantity} in stock`}
                      </span>
                    </div>
                  </div>
                </div>
              )})}
            </div>
          )}
        </div>
      </div>

      {/* Cart / POS Panel */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col h-fit min-h-[80vh] shadow-lg border-brand-orange border-t-4 order-1 lg:order-2 lg:self-start w-full">
        <div className="flex items-center space-x-2 mb-6 pb-4 border-b border-gray-100">
          <ShoppingCart className="w-6 h-6 text-brand-orange" />
          <h2 className="text-xl font-bold">Current Order</h2>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Customer / Delivery Location</label>
          <input 
            type="text" 
            value={customerLocation}
            onChange={(e) => setCustomerLocation(e.target.value)}
            placeholder="e.g. Walk-in, Customer Name, Address..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-orange/50 focus:border-brand-orange"
          />
        </div>

        <div className="mb-6">
          {cart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-gray-400">
              Cart is empty
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map(item => (
                <div key={item.productId} className={`p-3 rounded-lg border ${item.isFreeGift ? 'bg-orange-50 border-orange-200' : 'bg-gray-50 border-transparent'}`}>
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1 min-w-0 pr-2">
                      <h4 className="font-medium text-sm truncate">{item.name}</h4>
                      <div className="flex items-center mt-1">
                        <span className="text-xs text-gray-500 mr-2">Price:</span>
                        <input 
                          type="number" 
                          min="0"
                          step="0.01"
                          disabled={item.isFreeGift}
                          value={item.isFreeGift ? 0 : item.customPrice}
                          onChange={(e) => updateCustomPrice(item.productId, e.target.value)}
                          className="w-20 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-brand-orange disabled:bg-gray-100 disabled:text-gray-400"
                        />
                      </div>
                    </div>
                    <div className="flex items-center space-x-1">
                      <button onClick={() => updateQuantity(item.productId, -1)} className="p-1 rounded bg-white border shadow-sm hover:bg-gray-50">
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{item.cartQuantity}</span>
                      <button onClick={() => updateQuantity(item.productId, 1)} className="p-1 rounded bg-white border shadow-sm hover:bg-gray-50">
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-gray-200 mt-2">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={item.isFreeGift}
                        onChange={() => toggleFreeGift(item.productId)}
                        className="rounded text-brand-orange focus:ring-brand-orange"
                      />
                      <span className="text-xs font-medium text-orange-600">Free Gift</span>
                    </label>
                    <div className="flex items-center">
                      <span className="text-sm font-bold text-gray-800 mr-3">
                        Sub: ${item.isFreeGift ? '0.00' : (item.customPrice * item.cartQuantity).toFixed(2)}
                      </span>
                      <button onClick={() => removeFromCart(item.productId)} className="p-1 text-red-500 hover:bg-red-50 rounded">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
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
