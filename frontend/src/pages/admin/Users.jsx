import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, setDoc, collection, getDocs, deleteDoc, updateDoc } from 'firebase/firestore';
import { firebaseConfig, db } from '../../lib/firebase';
import toast from 'react-hot-toast';
import { UserPlus, Users as UsersIcon, Plus, X, Briefcase, DollarSign, Package, Trash2, Edit2 } from 'lucide-react';

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('sales');
  const [creating, setCreating] = useState(false);
  const [updating, setUpdating] = useState(false);

  const fetchUsersAndStats = async () => {
    setLoading(true);
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      const ordersSnap = await getDocs(collection(db, 'orders'));
      
      const ordersData = [];
      ordersSnap.forEach(doc => ordersData.push({ id: doc.id, ...doc.data() }));
      
      const usersData = [];
      usersSnap.forEach(doc => {
        const userData = doc.data();
        const uid = doc.id;
        
        let totalSalesCount = 0;
        let totalSalesAmount = 0;
        
        ordersData.forEach(order => {
          if (order.createdBy === uid) {
            totalSalesAmount += order.totalAmount || 0;
            if (order.items) {
               order.items.forEach(item => {
                 totalSalesCount += item.quantity || 0;
               });
            }
          }
        });
        
        usersData.push({
          id: uid,
          ...userData,
          totalSalesCount,
          totalSalesAmount
        });
      });
      
      // Sort by sales amount desc
      usersData.sort((a, b) => b.totalSalesAmount - a.totalSalesAmount);
      
      setUsers(usersData);
    } catch (error) {
      console.error(error);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsersAndStats();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    
    try {
      const secondaryApp = initializeApp(firebaseConfig, "Secondary" + Date.now());
      const secondaryAuth = getAuth(secondaryApp);
      
      const userCred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
      
      await setDoc(doc(db, 'users', userCred.user.uid), {
        email: userCred.user.email,
        name,
        role,
        createdAt: new Date().toISOString()
      });
      
      await signOut(secondaryAuth);
      
      toast.success(`${role} user created successfully!`);
      setEmail('');
      setPassword('');
      setName('');
      setShowCreateForm(false);
      fetchUsersAndStats(); // Refresh the list
    } catch (error) {
      console.error(error);
      toast.error(error.message || 'Failed to create user');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    if (!window.confirm(`Are you sure you want to remove the record for ${userName}? \n\nNote: This only deletes their profile/sales data from this list. To stop them from logging in, you must also delete them from the Firebase Auth console.`)) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'users', userId));
      toast.success('User record removed');
      fetchUsersAndStats();
    } catch (error) {
      console.error(error);
      toast.error('Failed to remove user record');
    }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      await updateDoc(doc(db, 'users', editingUser.id), {
        name: editingUser.name,
        role: editingUser.role
      });
      toast.success('User updated successfully');
      setEditingUser(null);
      fetchUsersAndStats();
    } catch (error) {
      console.error(error);
      toast.error('Failed to update user');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Staff Management</h1>
          <p className="text-gray-600 mt-2">View staff performance and manage user accounts.</p>
        </div>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="bg-brand-purple text-white px-4 py-2 rounded-lg font-bold flex items-center shadow-md hover:bg-purple-700 transition-all"
        >
          {showCreateForm ? <X className="w-5 h-5 mr-2" /> : <Plus className="w-5 h-5 mr-2" />}
          {showCreateForm ? 'Cancel' : 'Add New User'}
        </button>
      </div>

      {showCreateForm && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 animate-fade-in-up">
          <div className="flex items-center space-x-3 mb-6 pb-6 border-b border-gray-100">
            <div className="bg-purple-100 p-2 rounded-lg">
              <UserPlus className="w-6 h-6 text-brand-purple" />
            </div>
            <h2 className="text-xl font-semibold">New User Details</h2>
          </div>

          <form onSubmit={handleCreateUser} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-purple focus:border-transparent transition-all"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-purple focus:border-transparent transition-all"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="john@hi-gadget.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Temporary Password</label>
              <input
                type="password"
                required
                minLength={6}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-purple focus:border-transparent transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">System Role</label>
              <div className="flex space-x-4">
                <label className={`flex-1 flex items-center justify-center px-4 py-3 border rounded-lg cursor-pointer transition-colors ${role === 'sales' ? 'bg-purple-50 border-brand-purple text-brand-purple' : 'border-gray-200 hover:bg-gray-50'}`}>
                  <input
                    type="radio"
                    className="sr-only"
                    name="role"
                    value="sales"
                    checked={role === 'sales'}
                    onChange={(e) => setRole(e.target.value)}
                  />
                  <span className="font-medium">Salesperson</span>
                </label>
                <label className={`flex-1 flex items-center justify-center px-4 py-3 border rounded-lg cursor-pointer transition-colors ${role === 'admin' ? 'bg-purple-50 border-brand-purple text-brand-purple' : 'border-gray-200 hover:bg-gray-50'}`}>
                  <input
                    type="radio"
                    className="sr-only"
                    name="role"
                    value="admin"
                    checked={role === 'admin'}
                    onChange={(e) => setRole(e.target.value)}
                  />
                  <span className="font-medium">Administrator</span>
                </label>
              </div>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={creating}
                className="w-full md:w-auto bg-brand-purple text-white px-8 py-3 rounded-lg font-medium shadow-sm hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 transition-all flex justify-center items-center"
              >
                {creating ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Staff List & Performance */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center">
          <div className="bg-blue-100 p-2 rounded-lg mr-3">
            <UsersIcon className="w-5 h-5 text-blue-600" />
          </div>
          <h2 className="text-xl font-semibold">Staff Performance</h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="py-4 px-6 font-semibold text-xs text-gray-500 uppercase tracking-wider">Staff Member</th>
                <th className="py-4 px-6 font-semibold text-xs text-gray-500 uppercase tracking-wider">Role</th>
                <th className="py-4 px-6 font-semibold text-xs text-gray-500 uppercase tracking-wider text-right">Items Sold</th>
                <th className="py-4 px-6 font-semibold text-xs text-gray-500 uppercase tracking-wider text-right">Total Sales</th>
                <th className="py-4 px-6 font-semibold text-xs text-gray-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-gray-500">Loading staff data...</td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-gray-500">No staff found.</td>
                </tr>
              ) : (
                users.map(user => (
                  <tr key={user.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex flex-col">
                        <span className="font-bold text-gray-900">{user.name || 'Unknown'}</span>
                        <span className="text-sm text-gray-500">{user.email}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        user.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        <Briefcase className="w-3 h-3 mr-1" />
                        {user.role}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end text-gray-700">
                        <Package className="w-4 h-4 mr-1 text-gray-400" />
                        <span className="font-medium">{user.totalSalesCount}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end text-green-600 font-bold">
                        <DollarSign className="w-4 h-4 mr-1" />
                        <span>{user.totalSalesAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button 
                          onClick={() => setEditingUser(user)}
                          className="p-2 text-gray-400 hover:text-brand-purple transition-colors"
                          title="Edit user"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteUser(user.id, user.name)}
                          className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                          title="Delete record"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Edit Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 animate-fade-in-up">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Edit Staff Profile</h2>
              <button onClick={() => setEditingUser(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-purple"
                  value={editingUser.name}
                  onChange={(e) => setEditingUser({...editingUser, name: e.target.value})}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">System Role</label>
                <div className="flex space-x-2">
                  {['sales', 'admin'].map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setEditingUser({...editingUser, role: r})}
                      className={`flex-1 py-2 px-4 rounded-lg border text-sm font-medium transition-all ${
                        editingUser.role === r 
                          ? 'bg-purple-50 border-brand-purple text-brand-purple' 
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex space-x-3">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="flex-1 px-4 py-2 bg-brand-purple text-white rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50"
                >
                  {updating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Users;
