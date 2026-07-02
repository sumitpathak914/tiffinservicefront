import { useState, useEffect } from 'react';

// 👉 Change this to your actual backend API URL (Node.js, Django, etc.)
const API_BASE_URL = "http://localhost:5000/api";

function App() {
  // Authentication States
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoading, setIsLoading] = useState(false); // Added loading state

  // 1. DYNAMIC TIFFIN RATES
  const [rates, setRates] = useState({ Daily: 80, Weekly: 500, Monthly: 2200 });
  const [editingRates, setEditingRates] = useState({ ...rates });

  // 2. CUSTOMERS DATA
  const [users, setUsers] = useState([]);

  // Interactive UI States
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState("07");
  
  // New User Form State
  const [newUser, setNewUser] = useState({ 
    name: '', plan: 'Monthly', mobile: '', startDate: '', endDate: '' 
  });
  
  // Menu & Notifications
  const [todaysMenu, setTodaysMenu] = useState({ lunch: "", dinner: "" });
  const [editMenu, setEditMenu] = useState({ ...todaysMenu });
  const [notifications, setNotifications] = useState(["System initialized successfully."]);

  // ==========================================
  // API INTEGRATION LOGIC STARTS HERE
  // ==========================================

  // Check session on page load
  useEffect(() => {
    const token = sessionStorage.getItem('messAdminToken');
    if (token) setIsLoggedIn(true);
  }, []);

  // Fetch Dashboard Data when logged in
 

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      const headers = { Authorization: `Bearer ${sessionStorage.getItem('messAdminToken')}` };
      
      // Fetch Users, Rates, and Menu in parallel
      const [usersRes, ratesRes, menuRes] = await Promise.all([
        fetch(`${API_BASE_URL}/customers`, { headers }),
        fetch(`${API_BASE_URL}/rates`, { headers }),
        fetch(`${API_BASE_URL}/menu`, { headers })
      ]);

      if (usersRes.ok) setUsers(await usersRes.json());
      
      if (ratesRes.ok) {
        const fetchedRates = await ratesRes.json();
        setRates(fetchedRates);
        setEditingRates(fetchedRates);
      }
      
      if (menuRes.ok) {
        const fetchedMenu = await menuRes.json();
        setTodaysMenu(fetchedMenu);
        setEditMenu(fetchedMenu);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      pushNotification("⚠️ Failed to load dashboard data. Check server connection.");
    } finally {
      setIsLoading(false);
    }
  };
 useEffect(() => {
    if (isLoggedIn) {
      fetchDashboardData();
    }
  }, [isLoggedIn]);
  const pushNotification = (message) => {
    setNotifications(prev => [message, ...prev].slice(0, 10)); // Keep last 10
  }

  // API: Login
 const handleLogin = async (e) => {
  e.preventDefault();
  setIsLoading(true);

  try {
    // Hardcoded credentials
    const hardcodedEmail = "admin@example.com";
    const hardcodedPassword = "Admin@123";

    if (email === hardcodedEmail && password === hardcodedPassword) {
      // Dummy token
      const dummyToken = "hardcoded-jwt-token";

      sessionStorage.setItem("messAdminToken", dummyToken);
      setIsLoggedIn(true);
      setLoginError("");
    } else {
      setLoginError("Invalid email or password. Please try again.");
    }
  } catch (error) {
    setLoginError("Something went wrong.");
  } finally {
    setIsLoading(false);
  }
};

  // Logout
  const handleLogout = () => {
    sessionStorage.removeItem('messAdminToken');
    setIsLoggedIn(false);
    setEmail('');
    setPassword('');
  };

  // API: Add New Customer
  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUser.name || !newUser.mobile) return alert("Please fill all details!");
    if ((newUser.plan === 'Weekly' || newUser.plan === 'Monthly') && (!newUser.startDate || !newUser.endDate)) {
      return alert(`Please select both Start and End Dates for the ${newUser.plan} plan!`);
    }

    const payload = {
      ...newUser,
      joined: new Date().toISOString().split('T')[0],
      status: "Active",
      payment: "Pending",
      orderedToday: true,
      orderHistory: [new Date().toISOString().split('T')[0]]
    };

    try {
      const response = await fetch(`${API_BASE_URL}/customers`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('messAdminToken')}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const createdUser = await response.json();
        setUsers([...users, createdUser]); // Update UI with DB response
        pushNotification(`New customer "${newUser.name}" added successfully.`);
        setNewUser({ name: '', plan: 'Monthly', mobile: '', startDate: '', endDate: '' });
      }
    } catch (error) {
      alert("Failed to add user to database.");
    }
  };

  // API: Update Dynamic Rates
  const handleUpdateRates = async (e) => {
    e.preventDefault();
    const newRates = {
      Daily: Number(editingRates.Daily),
      Weekly: Number(editingRates.Weekly),
      Monthly: Number(editingRates.Monthly)
    };

    try {
      const response = await fetch(`${API_BASE_URL}/rates`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('messAdminToken')}`
        },
        body: JSON.stringify(newRates)
      });

      if (response.ok) {
        setRates(newRates);
        pushNotification("Tiffin pricing updated across the system.");
        alert("Rates updated successfully!");
      }
    } catch (error) {
      alert("Failed to update rates.");
    }
  };

  // API: Update Menu
  const handleUpdateMenu = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API_BASE_URL}/menu`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('messAdminToken')}`
        },
        body: JSON.stringify(editMenu)
      });

      if (response.ok) {
        setTodaysMenu(editMenu);
        pushNotification("Today's menu updated live.");
        alert("Menu updated successfully!");
      }
    } catch (error) {
      alert("Failed to update menu.");
    }
  };

  // API: Toggle Today's Order Attendance
  const toggleTodayOrder = async (id) => {
    const userToUpdate = users.find(u => u.id === id);
    const updatedOrderedToday = !userToUpdate.orderedToday;

    // Optimistic UI update for snappy feel
    setUsers(users.map(u => u.id === id ? { ...u, orderedToday: updatedOrderedToday } : u));

    try {
      const response = await fetch(`${API_BASE_URL}/customers/${id}/toggle-attendance`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('messAdminToken')}`
        },
        body: JSON.stringify({ orderedToday: updatedOrderedToday })
      });

      if (response.ok) {
        const updatedUser = await response.json();
        // Sync with actual DB response (History array updates, etc.)
        setUsers(prevUsers => prevUsers.map(u => u.id === id ? updatedUser : u));
      } else {
        throw new Error("Update failed");
      }
    } catch (error) {
      // Revert if API fails
      setUsers(users.map(u => u.id === id ? { ...u, orderedToday: !updatedOrderedToday } : u));
      alert("Failed to update attendance. Please try again.");
    }
  };

  // ==========================================
  // UI HELPERS & RENDER CODE BELOW
  // ==========================================

  const getFilteredOrders = (user, monthNumber) => {
    if (!user || !user.orderHistory) return [];
    return user.orderHistory.filter(dateStr => dateStr.split('-')[1] === monthNumber);
  };

  const calculateUserBill = (user, monthNumber) => {
    if (!user) return 0;
    const tiffinCount = getFilteredOrders(user, monthNumber).length;
    if (user.plan === 'Daily') return tiffinCount * rates.Daily;
    if (user.plan === 'Weekly') return tiffinCount > 0 ? rates.Weekly : 0;
    return tiffinCount > 0 ? rates.Monthly : 0;
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-gray-100">
          <div className="text-center mb-8">
            <span className="text-4xl">🍽️</span>
            <h2 className="text-2xl font-bold text-gray-900 mt-3">Mess Admin Login</h2>
          </div>
          <form onSubmit={handleLogin} className="space-y-5">
            {loginError && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-xs">{loginError}</div>}
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2.5 text-sm outline-none" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Password</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2.5 text-sm outline-none" />
            </div>
            <button type="submit" disabled={isLoading} className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-2.5 px-4 rounded-lg shadow-md">
              {isLoading ? "Authenticating..." : "Access Dashboard"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans pb-12">
      {/* Navbar */}
      <nav className="bg-orange-600 text-white shadow-lg px-6 py-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold tracking-wide flex items-center gap-2">
          🍽️ My Tifin Service {isLoading && <span className="text-xs font-normal opacity-70 animate-pulse">(Syncing...)</span>}
        </h1>
        <div className="flex items-center space-x-4">
          <span className="bg-orange-700 px-3 py-1 rounded-full text-xs font-semibold">Admin Panel</span>
          <button onClick={handleLogout} className="bg-white text-orange-700 font-bold px-3 py-1 rounded-lg text-xs">Logout</button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEFT COLUMN */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Analytics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-orange-500">
              <p className="text-sm text-gray-500 font-medium uppercase tracking-wider">Total Customers</p>
              <p className="text-2xl font-bold mt-1">{users.length}</p>
            </div>
            <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-green-500">
              <p className="text-sm text-gray-500 font-medium uppercase tracking-wider">Today's Meal Orders</p>
              <p className="text-2xl font-bold mt-1">{users.filter(u => u.orderedToday).length} Plates</p>
            </div>
            <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-red-500">
              <p className="text-sm text-gray-500 font-medium uppercase tracking-wider">Pending Payments</p>
              <p className="text-2xl font-bold mt-1 text-red-600">{users.filter(u => u.payment === 'Pending').length} Users</p>
            </div>
          </div>

          {/* Today's Tickets */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 shadow-sm">
            <h2 className="text-sm font-bold text-amber-900 uppercase flex items-center gap-2 mb-3">📦 Today's Deliveries ({users.filter(u => u.orderedToday).length})</h2>
            <div className="flex flex-wrap gap-2">
              {users.filter(u => u.orderedToday).map(user => (
                <span key={user.id} onClick={() => setSelectedUser(user)} className="bg-white border border-amber-300 text-gray-800 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1">
                  🟢 {user.name} <span className="text-gray-400 font-normal text-[10px]">({user.plan})</span>
                </span>
              ))}
            </div>
          </div>

          {/* Rates Form */}
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
            <h2 className="text-sm font-bold text-gray-900 mb-3">💰 Dynamic Plan Rates (₹)</h2>
            <form onSubmit={handleUpdateRates} className="grid grid-cols-3 gap-3 items-end">
              <div>
                <label className="text-[11px] font-medium text-gray-500 uppercase">Daily</label>
                <input type="number" value={editingRates.Daily} onChange={e => setEditingRates({...editingRates, Daily: e.target.value})} className="w-full border p-2 rounded-lg text-xs" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-gray-500 uppercase">Weekly</label>
                <input type="number" value={editingRates.Weekly} onChange={e => setEditingRates({...editingRates, Weekly: e.target.value})} className="w-full border p-2 rounded-lg text-xs" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-gray-500 uppercase">Monthly</label>
                <input type="number" value={editingRates.Monthly} onChange={e => setEditingRates({...editingRates, Monthly: e.target.value})} className="w-full border p-2 rounded-lg text-xs" />
              </div>
              <button type="submit" className="col-span-3 bg-gray-900 text-white text-xs py-2 rounded-lg font-semibold">Update Pricing</button>
            </form>
          </div>

          {/* Customer Table */}
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="p-5 border-b flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-900">👥 Customer Directory</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-xs uppercase text-gray-500 border-b">
                    <th className="p-4">Name</th>
                    <th className="p-4">Mobile</th>
                    <th className="p-4">Plan / Validity</th>
                    <th className="p-4">Payment</th>
                    <th className="p-4 text-center">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50/70">
                      <td className="p-4 font-bold text-orange-600 cursor-pointer" onClick={() => setSelectedUser(user)}>{user.name} 🔍</td>
                      <td className="p-4 text-gray-600">{user.mobile}</td>
                      <td className="p-4">
                        <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs">{user.plan}</span>
                        {user.startDate && <div className="text-[11px] text-gray-500 mt-1">📅 {user.startDate} to {user.endDate}</div>}
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${user.payment === 'Paid' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{user.payment}</span>
                      </td>
                      <td className="p-4 text-center">
                        <button onClick={() => toggleTodayOrder(user.id)} className={`text-xs px-3 py-1 rounded-full font-bold ${user.orderedToday ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                          {user.orderedToday ? 'Active Today' : 'Skipped'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Add User Form */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-orange-100">
            <h2 className="text-lg font-bold text-gray-900 mb-4">➕ Add New Customer</h2>
            <form onSubmit={handleAddUser} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input type="text" placeholder="Name" value={newUser.name} onChange={(e) => setNewUser({...newUser, name: e.target.value})} className="border rounded-lg p-2 text-sm" />
                <input type="tel" maxLength="10" placeholder="Mobile" value={newUser.mobile} onChange={(e) => setNewUser({...newUser, mobile: e.target.value})} className="border rounded-lg p-2 text-sm" />
                <select value={newUser.plan} onChange={(e) => setNewUser({...newUser, plan: e.target.value})} className="border rounded-lg p-2 text-sm bg-white">
                  <option value="Monthly">Monthly Plan</option>
                  <option value="Weekly">Weekly Plan</option>
                  <option value="Daily">Daily Plan</option>
                </select>
              </div>

              {(newUser.plan === 'Weekly' || newUser.plan === 'Monthly') && (
                <div className="bg-orange-50 p-4 rounded-xl grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-orange-950 mb-1">Start Date</label>
                    <input type="date" value={newUser.startDate} onChange={(e) => setNewUser({...newUser, startDate: e.target.value})} className="w-full border rounded-lg p-2 text-sm bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-orange-950 mb-1">End Date</label>
                    <input type="date" value={newUser.endDate} onChange={(e) => setNewUser({...newUser, endDate: e.target.value})} className="w-full border rounded-lg p-2 text-sm bg-white" />
                  </div>
                </div>
              )}
              <div className="text-right pt-2">
                <button type="submit" className="bg-orange-600 text-white font-semibold py-2 px-6 rounded-lg text-sm">Save Customer</button>
              </div>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          
          {/* Menu Card */}
          <div className="bg-gradient-to-br from-amber-500 to-orange-600 text-white p-6 rounded-xl shadow-md">
            <h2 className="text-xl font-bold mb-4">🚩 Today's Specials</h2>
            <div className="space-y-3">
              <div className="bg-white/10 p-3 rounded-lg backdrop-blur-sm">
                <span className="text-xs uppercase tracking-wider font-bold text-amber-100">☀️ Lunch</span>
                <p className="text-base font-medium mt-1">{todaysMenu.lunch}</p>
              </div>
              <div className="bg-white/10 p-3 rounded-lg backdrop-blur-sm">
                <span className="text-xs uppercase tracking-wider font-bold text-amber-100">🌙 Dinner</span>
                <p className="text-base font-medium mt-1">{todaysMenu.dinner}</p>
              </div>
            </div>
          </div>

          {/* Update Menu Form */}
          <div className="bg-white p-5 rounded-xl shadow-sm">
            <h3 className="text-sm font-bold mb-3">⚙️ Update Menu</h3>
            <form onSubmit={handleUpdateMenu} className="space-y-3">
              <input type="text" value={editMenu.lunch} onChange={(e) => setEditMenu({...editMenu, lunch: e.target.value})} className="w-full border rounded-lg p-2 text-xs" placeholder="Lunch details..." />
              <input type="text" value={editMenu.dinner} onChange={(e) => setEditMenu({...editMenu, dinner: e.target.value})} className="w-full border rounded-lg p-2 text-xs" placeholder="Dinner details..." />
              <button type="submit" className="w-full bg-gray-900 text-white py-1.5 rounded-lg text-xs">Update Menu</button>
            </form>
          </div>

          {/* Notifications */}
          <div className="bg-white p-5 rounded-xl shadow-sm">
            <h2 className="text-base font-bold mb-3">🔔 System Alerts</h2>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {notifications.map((note, idx) => (
                <div key={idx} className="bg-blue-50 text-blue-950 p-3 rounded-lg text-xs border-l-4 border-blue-500">{note}</div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* Pop-up Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full relative">
            <button onClick={() => setSelectedUser(null)} className="absolute top-4 right-4 text-gray-400 font-bold text-lg">✕</button>
            <h3 className="text-lg font-bold mb-4">📊 Monthly Statement</h3>
            
            <div className="bg-gray-50 p-4 rounded-xl space-y-2 mb-4">
              <p className="text-sm font-bold">Name: <span className="font-normal">{selectedUser.name}</span></p>
              <p className="text-sm font-bold">Plan: <span className="font-normal text-blue-600">{selectedUser.plan}</span></p>
            </div>

            <div className="mb-4">
              <select value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="w-full border p-2 rounded-lg text-sm">
                <option value="05">May 2026</option>
                <option value="06">June 2026</option>
                <option value="07">July 2026</option>
              </select>
            </div>

            <div className="border-t pt-4 grid grid-cols-2 gap-4">
              <div className="bg-orange-50/60 p-3 rounded-xl text-center">
                <span className="text-xs text-gray-500 font-medium block">Total Meals</span>
                <span className="text-xl font-bold text-orange-700">{getFilteredOrders(selectedUser, selectedMonth).length}</span>
              </div>
              <div className="bg-green-50/60 p-3 rounded-xl text-center">
                <span className="text-xs text-gray-500 font-medium block">Total Bill</span>
                <span className="text-xl font-bold text-green-700">₹{calculateUserBill(selectedUser, selectedMonth)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App;