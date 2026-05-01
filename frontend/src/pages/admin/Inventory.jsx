import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, runTransaction } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { Package, ArrowRightLeft, PlusCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const Inventory = () => {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const { currentUser } = useAuth();

  // Form states
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState('');
  const [type, setType] = useState('purchase'); // 'purchase' (restock warehouse) or 'transfer' (warehouse -> shop)

  const fetchData = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'stocks'));
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setStocks(data);
    } catch (e) {
      console.error(e);
      toast.error("Failed to fetch inventory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    const qtyNum = parseInt(quantity);
    if (!selectedProduct || isNaN(qtyNum) || qtyNum <= 0) {
      toast.error("Please enter a valid product and quantity");
      return;
    }

    setProcessing(true);
    try {
      await runTransaction(db, async (transaction) => {
        if (type === 'purchase') {
          // --- PURCHASE (Add to Warehouse) ---
          const warehouseStock = stocks.find(s => s.productId === selectedProduct && s.location === 'warehouse');
          
          if (!warehouseStock) {
            throw new Error(`Warehouse record for ${selectedProduct} not found.`);
          }

          const wRef = doc(db, 'stocks', warehouseStock.id);
          const wSnap = await transaction.get(wRef);
          
          if (!wSnap.exists()) throw new Error("Stock document missing");
          
          const currentQty = wSnap.data().quantity;
          
          transaction.update(wRef, {
            quantity: currentQty + qtyNum,
            updatedAt: new Date().toISOString()
          });

          // Record Movement (Absolute value)
          const movementRef = doc(collection(db, 'stock_movements'));
          transaction.set(movementRef, {
            type: 'purchase',
            productId: selectedProduct,
            quantity: qtyNum,
            from: 'supplier',
            to: 'warehouse',
            createdBy: currentUser.uid,
            createdAt: new Date().toISOString()
          });

        } else {
          // --- TRANSFER (Warehouse -> Shop) ---
          const warehouseStock = stocks.find(s => s.productId === selectedProduct && s.location === 'warehouse');
          const shopStock = stocks.find(s => s.productId === selectedProduct && s.location === 'shop');

          if (!warehouseStock || !shopStock) {
            throw new Error(`Stock records for ${selectedProduct} are missing.`);
          }

          const wRef = doc(db, 'stocks', warehouseStock.id);
          const sRef = doc(db, 'stocks', shopStock.id);

          // Atomic Read
          const [wSnap, sSnap] = await Promise.all([
            transaction.get(wRef),
            transaction.get(sRef)
          ]);

          const currentWQty = wSnap.data().quantity;
          const currentSQty = sSnap.data().quantity;

          // CRITICAL VALIDATION inside transaction
          if (currentWQty < qtyNum) {
            throw new Error(`Insufficient Warehouse stock. Available: ${currentWQty}`);
          }

          // Atomic Write
          transaction.update(wRef, {
            quantity: currentWQty - qtyNum,
            updatedAt: new Date().toISOString()
          });

          transaction.update(sRef, {
            quantity: currentSQty + qtyNum,
            updatedAt: new Date().toISOString()
          });

          // Record Movement (Absolute value)
          const movementRef = doc(collection(db, 'stock_movements'));
          transaction.set(movementRef, {
            type: 'transfer',
            productId: selectedProduct,
            quantity: qtyNum,
            from: 'warehouse',
            to: 'shop',
            createdBy: currentUser.uid,
            createdAt: new Date().toISOString()
          });
        }
      });

      toast.success(type === 'purchase' ? "Stock added to warehouse" : "Stock transferred to shop");
      setQuantity('');
      fetchData();
    } catch (e) {
      console.error(e);
      toast.error(e.message || "Transaction failed");
    } finally {
      setProcessing(false);
    }
  };

  const productsList = [...new Set(stocks.map(s => s.productId))];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Inventory Management</h1>
          <p className="text-gray-600 mt-2">Manage stock levels, purchases, and transfers.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Update Form */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 sticky top-8">
            <h2 className="text-xl font-bold mb-6 flex items-center">
              <PlusCircle className="w-5 h-5 mr-2 text-brand-purple" />
              Stock Action
            </h2>

            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Action Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('purchase')}
                    className={`px-3 py-2 text-sm font-medium rounded-lg border transition-all ${type === 'purchase' ? 'bg-brand-purple text-white border-brand-purple shadow-md' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}
                  >
                    Purchase (New)
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('transfer')}
                    className={`px-3 py-2 text-sm font-medium rounded-lg border transition-all ${type === 'transfer' ? 'bg-brand-orange text-white border-brand-orange shadow-md' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}
                  >
                    Transfer (Restock)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Select Product</label>
                <select
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-purple outline-none"
                  required
                >
                  <option value="">-- Choose Product --</option>
                  {productsList.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Quantity</label>
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-purple outline-none"
                  placeholder="0"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={processing}
                className={`w-full py-3 rounded-lg font-bold text-white transition-all flex justify-center items-center ${type === 'purchase' ? 'bg-brand-purple hover:bg-purple-700' : 'bg-brand-orange hover:bg-orange-600'}`}
              >
                {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm Update'}
              </button>
            </form>
          </div>
        </div>

        {/* Inventory List */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-6 border-b border-gray-100 bg-gray-50/50">
              <h2 className="text-xl font-bold">Current Stock Levels</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-6 py-4 font-semibold text-gray-600">Product</th>
                    <th className="px-6 py-4 font-semibold text-gray-600 text-center">Warehouse</th>
                    <th className="px-6 py-4 font-semibold text-gray-600 text-center">Shop</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="3" className="p-10 text-center text-gray-400">Loading inventory data...</td></tr>
                  ) : productsList.length === 0 ? (
                    <tr><td colSpan="3" className="p-10 text-center text-gray-400">No products found.</td></tr>
                  ) : (
                    productsList.map(pid => {
                      const wStock = stocks.find(s => s.productId === pid && s.location === 'warehouse')?.quantity || 0;
                      const sStock = stocks.find(s => s.productId === pid && s.location === 'shop')?.quantity || 0;
                      return (
                        <tr key={pid} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                          <td className="px-6 py-4 font-medium text-gray-900">{pid}</td>
                          <td className="px-6 py-4 text-center">
                            <span className={`px-3 py-1 rounded-full text-sm font-bold ${wStock < 10 ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                              {wStock}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`px-3 py-1 rounded-full text-sm font-bold transition-all ${
                                sStock <= 5 ? 'bg-red-600 text-white animate-pulse ring-4 ring-red-100' : 
                                sStock < 10 ? 'bg-orange-100 text-orange-700' : 
                                'bg-gray-100 text-gray-700'
                              }`}>
                                {sStock}
                              </span>
                              {sStock <= 5 && <span className="text-[10px] font-bold text-red-600 uppercase">Critical</span>}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Inventory;
