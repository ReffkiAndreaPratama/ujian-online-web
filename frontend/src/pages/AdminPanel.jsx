import React, { useEffect, useState } from 'react';
import api from '../utils/api';
import { Users, Plus, Edit2, Trash2, Search, Shield, UserCheck, X } from 'lucide-react';
import toast from 'react-hot-toast';

const EMPTY = { name:'', email:'', password:'', role:'student', is_active:true };

export default function AdminPanel() {
  const [users, setUsers]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [roleFilter, setRole]   = useState('all');
  const [modal, setModal]       = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm]         = useState(EMPTY);
  const [saving, setSaving]     = useState(false);

  const fetchUsers = () => {
    const p = new URLSearchParams();
    if (roleFilter !== 'all') p.append('role', roleFilter);
    if (search) p.append('search', search);
    api.get(`/users?${p}`).then(r => setUsers(r.data.users || [])).catch(console.error).finally(() => setLoading(false));
  };
  useEffect(fetchUsers, [search, roleFilter]);

  const openCreate = () => { setEditUser(null); setForm(EMPTY); setModal(true); };
  const openEdit   = (u)  => { setEditUser(u); setForm({ ...u, password:'' }); setModal(true); };

  const handleSave = async () => {
    if (!form.name || !form.email || (!editUser && !form.password)) { toast.error('Fill in all required fields'); return; }
    setSaving(true);
    try {
      if (editUser) { await api.put(`/users/${editUser.id}`, form); toast.success('User updated'); }
      else          { await api.post('/users', form); toast.success('User created'); }
      setModal(false); fetchUsers();
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"?`)) return;
    try { await api.delete(`/users/${id}`); toast.success('User deleted'); fetchUsers(); }
    catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
  };

  const roleBadge = { admin:'badge-purple', teacher:'badge-blue', student:'badge-green' };
  const roleLabel = { admin:'Administrator', teacher:'Teacher', student:'Student' };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">{users.length} users</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus size={16} /> Add User
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" className="input pl-10" placeholder="Search by name or email..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input sm:w-40" value={roleFilter} onChange={e => setRole(e.target.value)}>
          <option value="all">All Roles</option>
          <option value="admin">Admin</option>
          <option value="teacher">Teacher</option>
          <option value="student">Student</option>
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="skeleton h-16 rounded-2xl" />)}</div>
      ) : (
        <div className="table-wrapper">
          <table className="w-full text-sm">
            <thead className="table-header">
              <tr>
                <th className="table-th">User</th>
                <th className="table-th text-center">Role</th>
                <th className="table-th text-center">Status</th>
                <th className="table-th text-center hidden sm:table-cell">Joined</th>
                <th className="table-th text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} className="table-row">
                  <td className="table-td">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-gradient-to-br from-blue-400 to-blue-600 rounded-xl
                                      flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                        {u.name?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">{u.name}</p>
                        <p className="text-xs text-gray-400">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="table-td text-center">
                    <span className={`badge ${roleBadge[u.role]}`}>{roleLabel[u.role]}</span>
                  </td>
                  <td className="table-td text-center">
                    <span className={`badge ${u.is_active ? 'badge-green' : 'badge-gray'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="table-td text-center text-gray-400 text-xs hidden sm:table-cell">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                  <td className="table-td text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={() => openEdit(u)}
                        className="p-2 rounded-xl text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                        <Edit2 size={14} />
                      </button>
                      <button onClick={() => handleDelete(u.id, u.name)}
                        className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === 0 && (
            <div className="text-center py-16">
              <Users size={40} className="mx-auto mb-3 text-gray-200" />
              <p className="text-gray-500 font-semibold">No users found</p>
            </div>
          )}
        </div>
      )}

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900">
                {editUser ? 'Edit User' : 'Create User'}
              </h3>
              <button onClick={() => setModal(false)}
                className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 transition-colors">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="label">Full Name *</label>
                <input type="text" className="input" placeholder="John Doe"
                  value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label className="label">Email *</label>
                <input type="email" className="input" placeholder="john@example.com"
                  value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <div>
                <label className="label">
                  Password {editUser && <span className="text-gray-400 font-normal">(leave blank to keep)</span>}
                </label>
                <input type="password" className="input"
                  placeholder={editUser ? 'Leave blank to keep current' : 'Min. 6 characters'}
                  value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Role</label>
                  <select className="input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="label">Status</label>
                  <select className="input" value={form.is_active ? '1' : '0'}
                    onChange={e => setForm(f => ({ ...f, is_active: e.target.value === '1' }))}>
                    <option value="1">Active</option>
                    <option value="0">Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-7">
              <button onClick={() => setModal(false)} className="btn-secondary flex-1 py-3">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 py-3">
                {saving
                  ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  : editUser ? 'Save Changes' : 'Create User'
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
