import React, { useEffect, useState } from 'react';
import { collection, query, limit, getDocs, orderBy } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { db } from '../../lib/firebase';
import { Package, TrendingUp, AlertTriangle, Plus } from 'lucide-react';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalWarehouse: 0,
    totalShop: 0,
    lowStockItems: 0
  });

  const [recentMovements, setRecentMovements] = useState([]);

  useEffect(() => {
    // In a real app with many docs, you might aggregate this via Cloud Functions.
    // Here we will do a simple fetch for demonstration.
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
          if (data.quantity < 5) lowStock++; // threshold for low stock
        });

        setStats({
          totalWarehouse: wTotal,
          totalShop: sTotal,
          lowStockItems: lowStock
        });

        const q = query(collection(db, 'stock_movements'), orderBy('createdAt', 'desc'), limit(5));
        const movesSnap = await getDocs(q);
        const moves = movesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setRecentMovements(moves);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      }
    };

    fetchStats();
  }, []);

  return (
    <div>
    <div className="flex justify-between items-center mb-8">
      <h1 className="text-3xl font-bold text-gray-900">Overview</h1>
      <Link 
        to="/admin/products" 
        className="bg-brand-purple text-white px-4 py-2 rounded-lg font-bold flex items-center shadow-md hover:bg-purple-700 transition-all"
      >
        <Plus className="w-5 h-5 mr-2" />
        Add Product
      </Link>
    </div>
      
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex items-center border-l-4 border-brand-purple">
          <div className="bg-purple-100 p-4 rounded-full mr-4">
            <Package className="w-8 h-8 text-brand-purple" />
          </div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Warehouse Stock</p>
            <p className="text-3xl font-bold text-gray-900">{stats.totalWarehouse}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex items-center border-l-4 border-brand-orange">
          <div className="bg-orange-100 p-4 rounded-full mr-4">
            <TrendingUp className="w-8 h-8 text-brand-orange" />
          </div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Shop Stock</p>
            <p className="text-3xl font-bold text-gray-900">{stats.totalShop}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex items-center border-l-4 border-red-500">
          <div className="bg-red-100 p-4 rounded-full mr-4">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Low Stock Alerts</p>
            <p className="text-3xl font-bold text-gray-900">{stats.lowStockItems}</p>
          </div>
        </div>
      </div>

      {/* Recent Movements Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-bold mb-4">Recent Stock Movements</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="py-3 px-4 font-semibold text-sm text-gray-600">Product ID</th>
                <th className="py-3 px-4 font-semibold text-sm text-gray-600">Type</th>
                <th className="py-3 px-4 font-semibold text-sm text-gray-600">From &rarr; To</th>
                <th className="py-3 px-4 font-semibold text-sm text-gray-600">Quantity</th>
                <th className="py-3 px-4 font-semibold text-sm text-gray-600">Date</th>
              </tr>
            </thead>
            <tbody>
              {recentMovements.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-gray-500">No recent movements found</td>
                </tr>
              ) : (
                recentMovements.map((move) => (
                  <tr key={move.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm font-medium">{move.productId}</td>
                    <td className="py-3 px-4 text-sm">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        move.type === 'sale' ? 'bg-green-100 text-green-800' :
                        move.type === 'transfer' ? 'bg-blue-100 text-blue-800' :
                        'bg-purple-100 text-purple-800'
                      }`}>
                        {move.type.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {move.from || 'N/A'} &rarr; {move.to || 'N/A'}
                    </td>
                    <td className="py-3 px-4 text-sm font-bold">{move.quantity}</td>
                    <td className="py-3 px-4 text-sm text-gray-500">
                      {move.createdAt?.toDate ? move.createdAt.toDate().toLocaleDateString() : 'Just now'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
