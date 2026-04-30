import React, { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Package } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { currentUser, role } = useAuth();
  const navigate = useNavigate();

  // If already logged in, redirect based on role
  if (currentUser && role) {
    if (role === 'admin') return <Navigate to="/admin" replace />;
    if (role === 'sales') return <Navigate to="/sales" replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      
      let userRole = 'sales';
      const userDoc = await getDoc(doc(db, 'users', userCredential.user.uid));
      if (userDoc.exists()) {
        userRole = userDoc.data().role;
      }

      toast.success('Logged in successfully!');
      
      if (userRole === 'admin') {
        navigate('/admin');
      } else {
        navigate('/sales');
      }
    } catch (error) {
      console.error(error);
      if (error.code === 'auth/invalid-credential') {
        toast.error('Invalid user details. Please check your email and password.');
      } else {
        toast.error(error.message || 'Failed to log in. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const bootstrapAdmin = async () => {
    if (!email || !password) {
      toast.error('Please enter email and password first');
      return;
    }
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      
      // Create the admin document in Firestore
      await setDoc(doc(db, 'users', userCredential.user.uid), {
        email: userCredential.user.email,
        role: 'admin',
        name: 'Initial Admin',
        createdAt: new Date().toISOString()
      });

      toast.success('Admin document created! Logging in...');
      navigate('/admin');
    } catch (error) {
      console.error(error);
      if (error.code === 'auth/invalid-credential') {
        toast.error('Invalid user details. Please create the user in Firebase Auth first.');
      } else {
        toast.error('Bootstrap failed: ' + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-light flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-brand-purple p-3 rounded-2xl shadow-lg">
            <Package className="w-10 h-10 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-brand-dark">
          Hi-Gadget System
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          Sign in to your account
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 py-8 px-4 sm:px-10">
          <form className="space-y-6" onSubmit={handleLogin}>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Email address
              </label>
              <div className="mt-1">
                <input
                  type="email"
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-purple focus:border-transparent transition-all"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <div className="mt-1">
                <input
                  type="password"
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-purple focus:border-transparent transition-all"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-brand-purple text-white px-4 py-2 rounded-lg font-medium shadow-sm hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 transition-all flex justify-center mb-3"
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
              
              {/* 
              <button
                type="button"
                onClick={bootstrapAdmin}
                disabled={loading}
                className="w-full bg-white text-brand-purple border border-brand-purple px-4 py-2 rounded-lg font-medium shadow-sm hover:bg-purple-50 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 transition-all flex justify-center"
              >
                Bootstrap Admin (First Time)
              </button>
              */}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
