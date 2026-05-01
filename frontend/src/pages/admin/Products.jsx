import React, { useState, useEffect, useRef } from 'react';
import { collection, getDocs, doc, runTransaction, deleteDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { Package, Plus, Loader2, Tag, DollarSign, Folder, Barcode, ArrowRightLeft, Edit2, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import Papa from 'papaparse';

const Products = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false);
  const [currentProduct, setCurrentProduct] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const { currentUser } = useAuth();

  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  // New/Edit Product Form
  const [formData, setFormData] = useState({
    name: '',
    SKU: '',
    category: '',
    costPrice: '',
    sellingPrice: ''
  });

  // Initial Stock Form
  const [stockData, setStockData] = useState({
    warehouseQty: 0,
    shopQty: 0
  });

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'products'));
      setProducts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (e) {
      toast.error("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleOpenEdit = (product) => {
    setFormData({
      name: product.name,
      SKU: product.SKU,
      category: product.category,
      costPrice: product.costPrice,
      sellingPrice: product.sellingPrice
    });
    setIsEditing(true);
    setShowAddModal(true);
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const productId = formData.SKU.toLowerCase().replace(/\s+/g, '-');
      
      if (isEditing) {
        // --- EDIT LOGIC ---
        const productRef = doc(db, 'products', productId);
        await updateDoc(productRef, {
          name: formData.name,
          category: formData.category,
          costPrice: parseFloat(formData.costPrice),
          sellingPrice: parseFloat(formData.sellingPrice),
          updatedAt: new Date().toISOString()
        });
        toast.success("Product updated successfully!");
      } else {
        // --- CREATE LOGIC ---
        await runTransaction(db, async (transaction) => {
          const productRef = doc(db, 'products', productId);
          const warehouseStockRef = doc(db, 'stocks', `${productId}_warehouse`);
          const shopStockRef = doc(db, 'stocks', `${productId}_shop`);

          const pSnap = await transaction.get(productRef);
          if (pSnap.exists()) throw new Error("A product with this SKU already exists.");

          transaction.set(productRef, {
            ...formData,
            costPrice: parseFloat(formData.costPrice),
            sellingPrice: parseFloat(formData.sellingPrice),
            createdAt: new Date().toISOString()
          });

          transaction.set(warehouseStockRef, {
            productId,
            location: 'warehouse',
            quantity: 0,
            updatedAt: new Date().toISOString()
          });

          transaction.set(shopStockRef, {
            productId,
            location: 'shop',
            quantity: 0,
            updatedAt: new Date().toISOString()
          });
        });

        toast.success("Product created successfully!");
        setCurrentProduct(productId);
        setShowStockModal(true);
      }

      setFormData({ name: '', SKU: '', category: '', costPrice: '', sellingPrice: '' });
      setShowAddModal(false);
      setIsEditing(false);
      fetchProducts();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Are you sure you want to delete ${product.name}? This will NOT delete historical stock movements but will remove current stock records.`)) return;

    setProcessing(true);
    try {
      const productId = product.SKU.toLowerCase().replace(/\s+/g, '-');
      await deleteDoc(doc(db, 'products', productId));
      await deleteDoc(doc(db, 'stocks', `${productId}_warehouse`));
      await deleteDoc(doc(db, 'stocks', `${productId}_shop`));
      
      toast.success("Product deleted successfully");
      fetchProducts();
    } catch (e) {
      toast.error("Failed to delete product");
    } finally {
      setProcessing(false);
    }
  };

  const handleInitialStock = async (e) => {
    e.preventDefault();
    setProcessing(true);
    const wQty = parseInt(stockData.warehouseQty) || 0;
    const sQty = parseInt(stockData.shopQty) || 0;

    try {
      await runTransaction(db, async (transaction) => {
        const wRef = doc(db, 'stocks', `${currentProduct}_warehouse`);
        const sRef = doc(db, 'stocks', `${currentProduct}_shop`);

        const [wSnap, sSnap] = await Promise.all([
          transaction.get(wRef),
          transaction.get(sRef)
        ]);

        if (wQty > 0) {
          transaction.update(wRef, {
            quantity: wQty,
            updatedAt: new Date().toISOString()
          });

          transaction.set(doc(collection(db, 'stock_movements')), {
            type: 'purchase',
            productId: currentProduct,
            quantity: wQty,
            from: 'supplier',
            to: 'warehouse',
            createdBy: currentUser.uid,
            createdAt: new Date().toISOString(),
            notes: 'Initial stock entry'
          });
        }

        if (sQty > 0) {
          transaction.update(sRef, {
            quantity: sQty,
            updatedAt: new Date().toISOString()
          });

          transaction.set(doc(collection(db, 'stock_movements')), {
            type: 'transfer',
            productId: currentProduct,
            quantity: sQty,
            from: 'warehouse',
            to: 'shop',
            createdBy: currentUser.uid,
            createdAt: new Date().toISOString(),
            notes: 'Initial shop setup'
          });
        }
      });

      toast.success("Initial stock recorded!");
      setShowStockModal(false);
      setStockData({ warehouseQty: 0, shopQty: 0 });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toUpperCase(),
      complete: async (results) => {
        try {
          const rows = results.data;
          if (rows.length === 0) throw new Error("CSV file is empty");

          const chunks = [];
          for (let i = 0; i < rows.length; i += 100) {
            chunks.push(rows.slice(i, i + 100));
          }

          let successCount = 0;

          for (const chunk of chunks) {
            const batch = writeBatch(db);
            
            for (const row of chunk) {
              const name = row['PRODUCT NAME'];
              if (!name) continue;

              const productId = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
              const costPrice = parseFloat(row['COST PRICE']) || 0;
              const sellingPrice = parseFloat(row['SELLING PRICE']) || 0;
              const shopQty = parseInt(row['SHOP QUANTITY']) || 0;
              const warehouseQty = parseInt(row['WAREHOUSE QUANTITY']) || 0;

              const productRef = doc(db, 'products', productId);
              const warehouseStockRef = doc(db, 'stocks', `${productId}_warehouse`);
              const shopStockRef = doc(db, 'stocks', `${productId}_shop`);

              batch.set(productRef, {
                name: name,
                SKU: productId,
                category: 'Uncategorized',
                costPrice: costPrice,
                sellingPrice: sellingPrice,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
              }, { merge: true });

              batch.set(warehouseStockRef, {
                productId,
                location: 'warehouse',
                quantity: warehouseQty,
                updatedAt: new Date().toISOString()
              }, { merge: true });

              batch.set(shopStockRef, {
                productId,
                location: 'shop',
                quantity: shopQty,
                updatedAt: new Date().toISOString()
              }, { merge: true });

              if (warehouseQty > 0) {
                const movementRef = doc(collection(db, 'stock_movements'));
                batch.set(movementRef, {
                  type: 'purchase',
                  productId: productId,
                  quantity: warehouseQty,
                  from: 'supplier',
                  to: 'warehouse',
                  createdBy: currentUser.uid,
                  createdAt: new Date().toISOString(),
                  notes: 'CSV Bulk Upload'
                });
              }

              if (shopQty > 0) {
                const movementRef = doc(collection(db, 'stock_movements'));
                batch.set(movementRef, {
                  type: 'transfer',
                  productId: productId,
                  quantity: shopQty,
                  from: 'warehouse',
                  to: 'shop',
                  createdBy: currentUser.uid,
                  createdAt: new Date().toISOString(),
                  notes: 'CSV Bulk Upload (Direct to Shop)'
                });
              }
              successCount++;
            }
            await batch.commit();
          }

          toast.success(`Successfully uploaded ${successCount} products!`);
          fetchProducts();
        } catch (error) {
          console.error("CSV Upload Error:", error);
          toast.error("Failed to process CSV: " + error.message);
        } finally {
          setUploading(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      },
      error: (error) => {
        toast.error("Error reading CSV file");
        setUploading(false);
      }
    });
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Product Management</h1>
          <p className="text-gray-600 mt-2">Manage your catalog and product pricing.</p>
        </div>
        <div className="flex space-x-3 w-full sm:w-auto">
          <input 
            type="file" 
            accept=".csv" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            className="hidden" 
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex-1 sm:flex-none bg-white border border-gray-200 text-gray-700 px-4 sm:px-6 py-3 rounded-xl font-bold flex items-center justify-center shadow-sm hover:bg-gray-50 transition-all disabled:opacity-50"
          >
            {uploading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Upload className="w-5 h-5 mr-2" />}
            <span className="hidden sm:inline">{uploading ? 'Uploading...' : 'Upload CSV'}</span>
            <span className="sm:hidden">{uploading ? 'Wait...' : 'CSV'}</span>
          </button>
          <button 
            onClick={() => { setIsEditing(false); setFormData({ name: '', SKU: '', category: '', costPrice: '', sellingPrice: '' }); setShowAddModal(true); }}
            className="flex-1 sm:flex-none bg-brand-purple text-white px-4 sm:px-6 py-3 rounded-xl font-bold flex items-center justify-center shadow-lg hover:bg-purple-700 transition-all"
          >
            <Plus className="w-5 h-5 sm:mr-2" />
            <span className="hidden sm:inline">Add Product</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[600px] md:min-w-0">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-4 py-4 md:px-6 font-semibold text-gray-600 text-sm">Product Name</th>
                <th className="px-4 py-4 md:px-6 font-semibold text-gray-600 text-sm">SKU</th>
                <th className="px-4 py-4 md:px-6 font-semibold text-gray-600 text-sm">Category</th>
                <th className="px-4 py-4 md:px-6 font-semibold text-gray-600 text-sm text-right">Cost</th>
                <th className="px-4 py-4 md:px-6 font-semibold text-gray-600 text-sm text-right">Price</th>
                <th className="px-4 py-4 md:px-6 font-semibold text-gray-600 text-sm text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="p-10 text-center text-gray-400">Loading products...</td></tr>
              ) : products.length === 0 ? (
                <tr><td colSpan="6" className="p-10 text-center text-gray-400">No products found.</td></tr>
              ) : (
                products.map(p => (
                  <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-4 md:px-6 font-medium text-gray-900 text-sm">{p.name}</td>
                    <td className="px-4 py-4 md:px-6 text-gray-600 font-mono text-[10px] md:text-sm">{p.SKU}</td>
                    <td className="px-4 py-4 md:px-6 text-gray-600 text-sm">{p.category}</td>
                    <td className="px-4 py-4 md:px-6 text-gray-600 text-right text-sm">${p.costPrice?.toFixed(2)}</td>
                    <td className="px-4 py-4 md:px-6 font-bold text-brand-dark text-right text-sm">${p.sellingPrice?.toFixed(2)}</td>
                    <td className="px-4 py-4 md:px-6 text-center">
                      <div className="flex justify-center space-x-1 md:space-x-2">
                        <button onClick={() => handleOpenEdit(p)} className="p-1.5 md:p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                          <Edit2 className="w-4 h-4 md:w-5 h-5" />
                        </button>
                        <button onClick={() => handleDeleteProduct(p)} className="p-1.5 md:p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                          <Trash2 className="w-4 h-4 md:w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-gray-100 bg-brand-purple text-white">
              <h2 className="text-xl font-bold flex items-center">
                <Package className="w-6 h-6 mr-2" />
                {isEditing ? 'Edit Product' : 'Create New Product'}
              </h2>
            </div>
            <form onSubmit={handleAddProduct} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product Name</label>
                <div className="relative">
                  <Tag className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    required
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-brand-purple"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">SKU</label>
                  <div className="relative">
                    <Barcode className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      required
                      disabled={isEditing}
                      className={`w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-brand-purple ${isEditing ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                      value={formData.SKU}
                      onChange={(e) => setFormData({...formData, SKU: e.target.value})}
                    />
                  </div>
                  {isEditing && <p className="text-[10px] text-gray-400 mt-1">SKU cannot be changed.</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <div className="relative">
                    <Folder className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      required
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-brand-purple"
                      value={formData.category}
                      onChange={(e) => setFormData({...formData, category: e.target.value})}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cost Price ($)</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
                    <input
                      type="number"
                      step="0.01"
                      required
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-brand-purple"
                      value={formData.costPrice}
                      onChange={(e) => setFormData({...formData, costPrice: e.target.value})}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price ($)</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
                    <input
                      type="number"
                      step="0.01"
                      required
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-brand-purple"
                      value={formData.sellingPrice}
                      onChange={(e) => setFormData({...formData, sellingPrice: e.target.value})}
                    />
                  </div>
                </div>
              </div>

              <div className="flex space-x-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold hover:bg-gray-200 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={processing}
                  className="flex-1 py-3 bg-brand-purple text-white rounded-xl font-bold shadow-lg hover:bg-purple-700 transition-all flex justify-center"
                >
                  {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : isEditing ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showStockModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border-t-8 border-brand-orange">
            <div className="p-6 bg-orange-50">
              <h2 className="text-xl font-bold text-brand-orange flex items-center">
                <ArrowRightLeft className="w-6 h-6 mr-2" />
                Initial Stock Entry
              </h2>
              <p className="text-sm text-gray-600 mt-1">Set up starting quantities for <strong>{currentProduct}</strong></p>
            </div>
            <form onSubmit={handleInitialStock} className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Warehouse Quantity</label>
                <input
                  type="number"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-brand-orange text-lg"
                  value={stockData.warehouseQty}
                  onChange={(e) => setStockData({...stockData, warehouseQty: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Shop Quantity</label>
                <input
                  type="number"
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-brand-orange text-lg"
                  value={stockData.shopQty}
                  onChange={(e) => setStockData({...stockData, shopQty: e.target.value})}
                />
              </div>

              <button 
                type="submit" 
                disabled={processing}
                className="w-full py-4 bg-brand-orange text-white rounded-xl font-bold shadow-lg hover:bg-orange-600 transition-all flex justify-center"
              >
                {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Confirm & Initialize'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Products;
