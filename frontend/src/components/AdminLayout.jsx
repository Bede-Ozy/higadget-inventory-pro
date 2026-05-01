import React, { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Package, Users, LogOut, LayoutDashboard, Tag, History, Menu, X } from 'lucide-react';
import toast from 'react-hot-toast';

const AdminLayout = () => {
  const { logout, currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      toast.error('Failed to log out');
    }
  };

  const navItems = [
    { name: 'Dashboard', path: '/admin', icon: LayoutDashboard },
    { name: 'Inventory', path: '/admin/inventory', icon: Package },
    { name: 'Products', path: '/admin/products', icon: Tag },
    { name: 'History', path: '/admin/movements', icon: History },
    { name: 'Create User', path: '/admin/create-user', icon: Users },
  ];

  const closeSidebar = () => setIsSidebarOpen(false);

  return (
    <div className="min-h-screen bg-brand-light flex flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden bg-white shadow-sm px-4 py-4 flex justify-between items-center z-50">
        <div className="flex items-center space-x-3">
          <div className="bg-brand-purple p-2 rounded-lg">
            <Package className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg font-bold text-brand-dark">Hi-Gadget</span>
        </div>
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
        >
          {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Sidebar Overlay (Mobile) */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-sm"
          onClick={closeSidebar}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-40 bg-white shadow-xl md:shadow-md flex flex-col transition-all duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        ${isCollapsed ? 'md:w-20' : 'md:w-64'} w-64
      `}>
        <div 
          className={`p-6 hidden md:flex items-center cursor-pointer transition-all hover:bg-gray-50 ${isCollapsed ? 'justify-center' : ''}`}
          onClick={() => setIsCollapsed(!isCollapsed)}
          title="Toggle Sidebar"
        >
          <div className="bg-brand-purple p-2 rounded-lg shrink-0">
            <Package className="w-6 h-6 text-white" />
          </div>
          <span className={`text-xl font-bold text-brand-dark whitespace-nowrap transition-all duration-300 overflow-hidden ${
            isCollapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[200px] opacity-100 ml-3'
          }`}>
            Hi-Gadget
          </span>
        </div>

        <div className="flex-1 px-4 space-y-2 mt-6">
          {navItems.map((item, index) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={closeSidebar}
                title={isCollapsed ? item.name : undefined}
                className={`flex items-center py-3 rounded-lg transition-all ${
                  isCollapsed ? 'justify-center px-0' : 'px-4'
                } ${
                  isActive
                    ? 'bg-brand-purple text-white shadow-md'
                    : 'text-gray-600 hover:bg-purple-50 hover:text-brand-purple'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span 
                  className={`font-medium whitespace-nowrap transition-all duration-500 transform overflow-hidden ${
                    isCollapsed ? 'max-w-0 opacity-0 translate-y-4 ml-0' : 'max-w-[200px] opacity-100 translate-y-0 ml-3'
                  }`}
                  style={{ transitionDelay: isCollapsed ? '0ms' : `${index * 50}ms` }}
                >
                  {item.name}
                </span>
              </Link>
            );
          })}
        </div>

        <div className="p-4 border-t border-gray-100">
          <div className={`transition-all duration-300 overflow-hidden ${isCollapsed ? 'max-h-0 opacity-0 mb-0' : 'max-h-12 opacity-100 mb-4'}`}>
            <div className="px-4 py-2 text-xs text-gray-400 truncate bg-gray-50 rounded-lg">
              {currentUser?.email}
            </div>
          </div>
          <button
            onClick={handleLogout}
            title={isCollapsed ? "Logout" : undefined}
            className={`flex items-center w-full text-left text-red-600 hover:bg-red-50 rounded-lg transition-all ${
              isCollapsed ? 'justify-center px-0 py-3' : 'px-4 py-3'
            }`}
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span className={`font-medium whitespace-nowrap transition-all duration-300 overflow-hidden ${
              isCollapsed ? 'max-w-0 opacity-0 ml-0' : 'max-w-[100px] opacity-100 ml-3'
            }`}>
              Logout
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden w-full">
        <div className="max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
