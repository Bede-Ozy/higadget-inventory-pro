import React, { useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { firebaseConfig, db } from '../../lib/firebase';
import toast from 'react-hot-toast';
import { UserPlus } from 'lucide-react';

const CreateUser = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('sales');
  const [loading, setLoading] = useState(false);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      // Use a secondary app instance so we don't log out the current admin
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
    } catch (error) {
      console.error(error);
      toast.error(error.message || 'Failed to create user');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Create New User</h1>
        <p className="text-gray-600 mt-2">Add a new salesperson or administrator to the system.</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center space-x-3 mb-6 pb-6 border-b border-gray-100">
          <div className="bg-purple-100 p-2 rounded-lg">
            <UserPlus className="w-6 h-6 text-brand-purple" />
          </div>
          <h2 className="text-xl font-semibold">User Details</h2>
        </div>

        <form onSubmit={handleCreateUser} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name
              </label>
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
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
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
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Temporary Password
            </label>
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
            <label className="block text-sm font-medium text-gray-700 mb-2">
              System Role
            </label>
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
              disabled={loading}
              className="w-full bg-brand-purple text-white px-4 py-2 rounded-lg font-medium shadow-sm hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 transition-all flex justify-center items-center py-3"
            >
              {loading ? 'Creating User...' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateUser;
