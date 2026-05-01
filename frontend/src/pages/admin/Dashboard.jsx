import React, { useEffect, useState } from 'react';
import { collection, query, limit, getDocs, orderBy, getCountFromServer } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { db } from '../../lib/firebase';
import { Package, TrendingUp, AlertTriangle, Plus, FileDown, DollarSign, Briefcase, ArrowRightLeft, Tag } from 'lucide-react';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalWarehouse: 0,
    totalShop: 0,
    lowStockItems: 0,
    totalSales: 0,
    totalProfit: 0,
    totalProducts: 0
  });

  const [recentMovements, setRecentMovements] = useState([]);
  const [orders, setOrders] = useState([]);

  const downloadOrdersCSV = () => {
    if (orders.length === 0) return;
    const headers = ['Order ID', 'Date', 'Customer Location', 'Total Amount', 'Created By'];
    const rows = orders.map(o => [
      o.id,
      o.createdAt,
      o.customerLocation || 'Walk-in',
      o.totalAmount,
      o.createdBy
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `orders_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
  };

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const stocksSnap = await getDocs(collection(db, 'stocks'));
        let wTotal = 0;
        let sTotal = 0;
        let lowStock = 0;

        stocksSnap.forEach(doc => {
          const data = doc.data();
          if (data.location === 'warehouse') wTotal += data.quantity;
          if (data.location === 'shop') sTotal += data.quantity;
          if (data.quantity <= 5) lowStock++;
        });

        const ordersSnap = await getDocs(collection(db, 'orders'));
        let totalSales = 0;
        let totalProfit = 0;
        const allOrders = [];

        ordersSnap.forEach(doc => {
          const data = { id: doc.id, ...doc.data() };
          totalSales += data.totalAmount || 0;
          if (data.items) {
            data.items.forEach(item => {
              if (!item.isFreeGift) {
                totalProfit += ((item.price || 0) - (item.costPrice || 0)) * item.quantity;
              }
            });
          }
          allOrders.push(data);
        });

        allOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setOrders(allOrders);

        const productsCountSnap = await getCountFromServer(collection(db, 'products'));
        const totalProducts = productsCountSnap.data().count;

        setStats({
          totalWarehouse: wTotal,
          totalShop: sTotal,
          lowStockItems: lowStock,
          totalSales,
          totalProfit,
          totalProducts
        });

        const q = query(collection(db, 'stock_movements'), orderBy('createdAt', 'desc'), limit(5));
        const movesSnap = await getDocs(q);
        setRecentMovements(movesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      }
    };
    fetchStats();
  }, []);

  return (
    <div>
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
      <h1 className="text-3xl font-bold text-gray-900">Admin Overview</h1>
      <div className="flex space-x-3">
        <button 
          onClick={downloadOrdersCSV}
          className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-lg font-bold flex items-center shadow-sm hover:bg-gray-50 transition-all"
        >
          <FileDown className="w-5 h-5 mr-2" />
          Export Orders
        </button>
        <Link 
          to="/admin/products" 
          className="bg-brand-purple text-white px-4 py-2 rounded-lg font-bold flex items-center shadow-md hover:bg-purple-700 transition-all"
        >
          <Plus className="w-5 h-5 mr-2" />
          Add Product
        </Link>
      </div>
    </div>
      
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col border-t-4 border-indigo-500">
          <div className="flex items-center mb-2">
            <Tag className="w-5 h-5 text-indigo-600 mr-2" />
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Total Products</p>
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.totalProducts}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col border-t-4 border-brand-purple">
          <div className="flex items-center mb-2">
            <Package className="w-5 h-5 text-brand-purple mr-2" />
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Warehouse</p>
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.totalWarehouse}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col border-t-4 border-brand-orange">
          <div className="flex items-center mb-2">
            <TrendingUp className="w-5 h-5 text-brand-orange mr-2" />
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Shop Stock</p>
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.totalShop}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col border-t-4 border-red-500">
          <div className="flex items-center mb-2">
            <AlertTriangle className="w-5 h-5 text-red-600 mr-2" />
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Low Stock</p>
          </div>
          <p className="text-2xl font-bold text-gray-900">{stats.lowStockItems}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col border-t-4 border-green-500">
          <div className="flex items-center mb-2">
            <DollarSign className="w-5 h-5 text-green-600 mr-2" />
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Total Sales</p>
          </div>
          <p className="text-2xl font-bold text-gray-900">${stats.totalSales.toLocaleString()}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col border-t-4 border-blue-500">
          <div className="flex items-center mb-2">
            <Briefcase className="w-5 h-5 text-blue-600 mr-2" />
            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Net Profit</p>
          </div>
          <p className="text-2xl font-bold text-gray-900">${stats.totalProfit.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Movements Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 overflow-hidden">
          <h2 className="text-xl font-bold mb-4 flex items-center text-gray-800">
            <ArrowRightLeft className="w-5 h-5 mr-2 text-brand-purple" />
            Stock Movements
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="py-3 px-2 font-semibold text-xs text-gray-500 uppercase tracking-wider">Product</th>
                  <th className="py-3 px-2 font-semibold text-xs text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="py-3 px-2 font-semibold text-xs text-gray-500 uppercase tracking-wider text-right">Qty</th>
                </tr>
              </thead>
              <tbody>
                {recentMovements.length === 0 ? (
                  <tr><td colSpan="3" className="py-8 text-center text-gray-500">No data</td></tr>
                ) : (
                  recentMovements.map((move) => (
                    <tr key={move.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="py-3 px-2 text-sm font-medium">{move.productId}</td>
                      <td className="py-3 px-2 text-xs">
                        <span className={`px-2 py-0.5 rounded-full ${
                          move.type === 'sale' ? 'bg-green-100 text-green-800' :
                          move.type === 'transfer' ? 'bg-blue-100 text-blue-800' :
                          'bg-purple-100 text-purple-800'
                        }`}>
                          {move.type}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-sm font-bold text-right">{move.quantity}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Orders History Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 overflow-hidden">
          <h2 className="text-xl font-bold mb-4 flex items-center text-gray-800">
            <TrendingUp className="w-5 h-5 mr-2 text-green-600" />
            Completed Orders
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="py-3 px-2 font-semibold text-xs text-gray-500 uppercase tracking-wider">ID</th>
                  <th className="py-3 px-2 font-semibold text-xs text-gray-500 uppercase tracking-wider">Location</th>
                  <th className="py-3 px-2 font-semibold text-xs text-gray-500 uppercase tracking-wider text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr><td colSpan="3" className="py-8 text-center text-gray-500">No orders found</td></tr>
                ) : (
                  orders.slice(0, 5).map((order) => (
                    <tr key={order.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="py-3 px-2 text-xs font-mono text-gray-400">{order.id?.substring(0, 8)}...</td>
                      <td className="py-3 px-2 text-sm">{order.customerLocation || 'Walk-in'}</td>
                      <td className="py-3 px-2 text-sm font-bold text-right text-green-600">${order.totalAmount?.toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
