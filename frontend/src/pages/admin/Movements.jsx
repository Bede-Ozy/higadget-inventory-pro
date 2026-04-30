import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Download, Filter, Search, Calendar, Loader2, ArrowRight, History } from 'lucide-react';
import toast from 'react-hot-toast';

const Movements = () => {
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Filters
  const [filters, setFilters] = useState({
    type: 'all',
    location: 'all',
    startDate: '',
    endDate: '',
    search: ''
  });

  const fetchMovements = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'stock_movements'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMovements(data);
    } catch (e) {
      console.error(e);
      toast.error("Failed to load movement history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMovements();
  }, []);

  const filteredMovements = movements.filter(m => {
    const matchesType = filters.type === 'all' || m.type === filters.type;
    const matchesLocation = filters.location === 'all' || m.from === filters.location || m.to === filters.location;
    const matchesSearch = !filters.search || m.productId.toLowerCase().includes(filters.search.toLowerCase());
    
    let matchesDate = true;
    if (filters.startDate || filters.endDate) {
      const date = new Date(m.createdAt);
      if (filters.startDate && date < new Date(filters.startDate)) matchesDate = false;
      if (filters.endDate) {
          const end = new Date(filters.endDate);
          end.setHours(23, 59, 59, 999);
          if (date > end) matchesDate = false;
      }
    }
    
    return matchesType && matchesLocation && matchesSearch && matchesDate;
  });

  const downloadCSV = () => {
    if (filteredMovements.length === 0) {
      toast.error("No data to export");
      return;
    }

    setExporting(true);
    try {
      const headers = ['Date', 'Product SKU', 'Movement Type', 'From', 'To', 'Quantity', 'Notes'];
      const rows = filteredMovements.map(m => [
        new Date(m.createdAt).toLocaleString(),
        m.productId,
        m.type.toUpperCase(),
        m.from || 'N/A',
        m.to || 'N/A',
        m.quantity,
        m.notes || ''
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `stock_report_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("CSV Exported Successfully!");
    } catch (e) {
      toast.error("Export failed");
    } finally {
      setExporting(false);
    }
  };

  const setQuickRange = (days) => {
    const end = new Date().toISOString().split('T')[0];
    const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    setFilters({ ...filters, startDate: start, endDate: end });
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center">
            <History className="w-8 h-8 mr-3 text-brand-purple" />
            Stock Movement History
          </h1>
          <p className="text-gray-600 mt-1">Audit trail of all inventory changes across the system.</p>
        </div>
        <button 
          onClick={downloadCSV}
          disabled={exporting || loading}
          className="flex items-center px-6 py-3 bg-green-600 text-white rounded-xl font-bold shadow-lg hover:bg-green-700 transition-all disabled:bg-gray-300"
        >
          {exporting ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Download className="w-5 h-5 mr-2" />}
          Export CSV
        </button>
      </div>

      {/* Filters Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search Product (SKU)</label>
            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <input 
                type="text"
                placeholder="Ex: iphone-15..."
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-purple"
                value={filters.search}
                onChange={(e) => setFilters({...filters, search: e.target.value})}
              />
            </div>
          </div>

          {/* Type Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Movement Type</label>
            <select 
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-purple"
              value={filters.type}
              onChange={(e) => setFilters({...filters, type: e.target.value})}
            >
              <option value="all">All Types</option>
              <option value="sale">Sales</option>
              <option value="transfer">Transfers</option>
              <option value="purchase">Purchases</option>
            </select>
          </div>

          {/* Location Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Location Involvement</label>
            <select 
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-brand-purple"
              value={filters.location}
              onChange={(e) => setFilters({...filters, location: e.target.value})}
            >
              <option value="all">All Locations</option>
              <option value="warehouse">Warehouse</option>
              <option value="shop">Shop</option>
              <option value="supplier">Supplier</option>
              <option value="customer">Customer</option>
            </select>
          </div>

          {/* Date Range */}
          <div className="lg:col-span-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Date Range</label>
            <div className="grid grid-cols-[1fr,auto,1fr] items-center gap-2">
              <input 
                type="date" 
                className="w-full px-2 py-2 border border-gray-200 rounded-xl text-[12px] md:text-sm outline-none focus:ring-1 focus:ring-brand-purple min-w-0"
                value={filters.startDate}
                onChange={(e) => setFilters({...filters, startDate: e.target.value})}
              />
              <span className="text-gray-400 text-xs">to</span>
              <input 
                type="date" 
                className="w-full px-2 py-2 border border-gray-200 rounded-xl text-[12px] md:text-sm outline-none focus:ring-1 focus:ring-brand-purple min-w-0"
                value={filters.endDate}
                onChange={(e) => setFilters({...filters, endDate: e.target.value})}
              />
            </div>
          </div>
        </div>

        {/* Quick Date Selectors */}
        <div className="mt-6 flex flex-wrap gap-2 pt-6 border-t border-gray-50">
          <span className="text-sm text-gray-500 mr-2 py-1">Quick Filter:</span>
          <button onClick={() => setQuickRange(7)} className="px-3 py-1 text-xs font-semibold bg-gray-100 text-gray-600 rounded-full hover:bg-brand-purple hover:text-white transition-all">Last 7 Days</button>
          <button onClick={() => setQuickRange(30)} className="px-3 py-1 text-xs font-semibold bg-gray-100 text-gray-600 rounded-full hover:bg-brand-purple hover:text-white transition-all">Last 30 Days</button>
          <button onClick={() => setFilters({...filters, startDate: '', endDate: ''})} className="px-3 py-1 text-xs font-semibold bg-gray-100 text-gray-600 rounded-full hover:bg-gray-500 hover:text-white transition-all">Clear Dates</button>
        </div>
      </div>

      {/* Movements List */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Timestamp</th>
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Product SKU</th>
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Type</th>
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm text-center">Path</th>
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm text-right">Qty</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5" className="p-20 text-center text-gray-400">Fetching history...</td></tr>
              ) : filteredMovements.length === 0 ? (
                <tr><td colSpan="5" className="p-20 text-center text-gray-400">No records found matching filters.</td></tr>
              ) : (
                filteredMovements.map(m => (
                  <tr key={m.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 text-xs text-gray-500 tabular-nums">
                      {new Date(m.createdAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 font-bold text-gray-800 text-sm">{m.productId}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider ${
                        m.type === 'sale' ? 'bg-green-100 text-green-700' :
                        m.type === 'transfer' ? 'bg-blue-100 text-blue-700' :
                        'bg-purple-100 text-purple-700'
                      }`}>
                        {m.type.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center space-x-2 text-xs font-medium text-gray-600">
                        <span className="bg-gray-100 px-2 py-1 rounded">{m.from || '?'}</span>
                        <ArrowRight className="w-3 h-3 text-gray-400" />
                        <span className="bg-gray-100 px-2 py-1 rounded">{m.to || '?'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-gray-900">{m.quantity}</td>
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

export default Movements;
