import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  FileText,
  CheckSquare,
  BarChart3,
  Settings,
  LogOut,
  Plus,
  Search,
  Bell,
  User as UserIcon,
  ChevronRight,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  BrainCircuit,
  Send,
  Loader2,
  Menu,
  X,
  BookOpen,
  FlaskConical,
  ShieldCheck,
  Heart,
  Gavel,
  Calendar,
  ExternalLink,
  Filter,
  KeyRound,
  AlertTriangle,
  Download
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import ReactMarkdown from 'react-markdown';
import { User, KpiCategory, KpiRecord, AppStats } from './types';
import { callGeminiAI } from './services/geminiService';
import { exportKpiReport } from './services/exportDocx';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ICON_MAP: Record<string, any> = {
  BookOpen,
  FlaskConical,
  ShieldCheck,
  Heart,
  Gavel,
  Calendar
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [categories, setCategories] = useState<KpiCategory[]>([]);
  const [records, setRecords] = useState<KpiRecord[]>([]);
  const [stats, setStats] = useState<AppStats | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);
  const [aiMessage, setAiMessage] = useState('');
  const [aiChat, setAiChat] = useState<{ role: 'user' | 'ai', text: string }[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiError, setApiError] = useState('');
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState('');
  const [suggestSuccess, setSuggestSuccess] = useState('');

  // Form states
  const [formData, setFormData] = useState({
    title: '',
    category_id: '',
    description: '',
    evidence_url: '',
    period_type: 'MONTH',
    period_value: format(new Date(), 'yyyy-MM'),
    score: 0
  });

  useEffect(() => {
    fetchMe();
    fetchUsers();
    fetchCategories();

    // Check API Key
    const storedKey = localStorage.getItem('geminiApiKey');
    if (storedKey) {
      setApiKeyInput(storedKey);
    } else {
      setIsApiKeyModalOpen(true);
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchRecords();
      fetchStats();
    }
  }, [user]);

  const fetchMe = async () => {
    const res = await fetch('/api/me');
    const data = await res.json();
    setUser(data);
  };

  const fetchUsers = async () => {
    const res = await fetch('/api/users');
    const data = await res.json();
    setAllUsers(data);
  };

  const fetchCategories = async () => {
    const res = await fetch('/api/categories');
    const data = await res.json();
    setCategories(data);
  };

  const fetchRecords = async () => {
    if (!user) return;
    const res = await fetch(`/api/records?lecturer_id=${user.id}&role=${user.role}&department=${user.department}`);
    const data = await res.json();
    setRecords(data);
  };

  const fetchStats = async () => {
    const res = await fetch('/api/stats');
    const data = await res.json();
    setStats(data);
  };

  const handleLoginAs = async (id: number) => {
    const res = await fetch('/api/login-as', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    const data = await res.json();
    setUser(data);
  };

  const handleSaveApiKey = () => {
    if (!apiKeyInput.trim()) {
      setApiError('API Key không được để trống');
      return;
    }
    localStorage.setItem('geminiApiKey', apiKeyInput.trim());
    setApiError('');
    setIsApiKeyModalOpen(false);
  };

  const handleSuggestCategory = async () => {
    if (!formData.title.trim()) {
      setSuggestError('Vui lòng nhập Tiêu đề hoạt động trước khi dùng AI gợi ý.');
      setSuggestSuccess('');
      return;
    }
    setIsSuggesting(true);
    setSuggestError('');
    setSuggestSuccess('');

    const context = `
      Bạn là một trợ lý AI phân loại KPI giảng viên.
      Dưới đây là danh sách các danh mục hợp lệ (ID: Tên):
      ${categories.map(c => `- ${c.id}: ${c.name}`).join('\n')}
      
      Hoạt động của giảng viên: "${formData.title}"
      
      Hãy chọn ID phù hợp nhất. CHỈ TRẢ VỀ DUY NHẤT 1 SỐ LÀ ID CỦA DANH MỤC, KHÔNG GIẢI THÍCH THÊM. NẾU KHÔNG CHẮC CHẮN TRẢ VỀ RỖNG.
    `;

    try {
      const response = await callGeminiAI(context);
      const matchedId = parseInt(response.trim());
      if (!isNaN(matchedId) && categories.some(c => c.id === matchedId)) {
        setFormData(prev => ({ ...prev, category_id: matchedId.toString() }));
        setSuggestSuccess('Đã gợi ý danh mục thành công!');
      } else {
        setSuggestError('AI trả về lời giải thích thay vì ID hoặc không tìm được danh mục phù hợp. Vui lòng chọn thủ công.');
      }
    } catch (err: any) {
      setSuggestError(err.message || "Tất cả các model AI đều thất bại.");
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleExportDocx = async () => {
    try {
      if (user) await exportKpiReport(user, records, stats);
    } catch (err) {
      console.error(err);
      alert('Không thể xuất file Word. Vui lòng thử lại sau.');
    }
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const res = await fetch('/api/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...formData, lecturer_id: user.id })
    });

    if (res.ok) {
      setIsModalOpen(false);
      setFormData({
        title: '',
        category_id: '',
        description: '',
        evidence_url: '',
        period_type: 'MONTH',
        period_value: format(new Date(), 'yyyy-MM'),
        score: 0
      });
      fetchRecords();
      fetchStats();
    }
  };

  const handleApprove = async (recordId: number, status: 'APPROVED' | 'REJECTED') => {
    if (!user) return;
    const level = user.role === 'DEPT_HEAD' ? 'DEPT' : 'FACULTY';
    const comment = prompt('Nhập nhận xét (tùy chọn):') || '';

    const res = await fetch('/api/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        record_id: recordId,
        approver_id: user.id,
        level,
        status,
        comment
      })
    });

    if (res.ok) {
      fetchRecords();
      fetchStats();
    }
  };

  const handleAiAsk = async () => {
    if (!aiMessage.trim()) return;
    const msg = aiMessage;
    setAiMessage('');
    setAiChat(prev => [...prev, { role: 'user', text: msg }]);
    setIsAiLoading(true);

    const context = `
      Dữ liệu KPI hiện tại:
      - Tổng số: ${stats?.summary.total}
      - Đã duyệt: ${stats?.summary.approved}
      - Chờ duyệt: ${stats?.summary.pending}
      - Bị từ chối: ${stats?.summary.rejected}
      
      Câu hỏi của người dùng: ${msg}
    `;

    try {
      const response = await callGeminiAI(context);
      if (response) {
        setAiChat(prev => [...prev, { role: 'ai', text: response }]);
      }
    } catch (err: any) {
      setAiChat(prev => [...prev, { role: 'ai', text: `❌ Lỗi: ${err.message}` }]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  if (!user) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 font-['Be_Vietnam_Pro']">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex font-['Be_Vietnam_Pro'] text-slate-900">
      {/* Sidebar */}
      <aside className={cn(
        "bg-white border-r border-slate-200 transition-all duration-300 flex flex-col z-40",
        isSidebarOpen ? "w-64" : "w-20"
      )}>
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-blue-600 flex items-center justify-center text-white shadow-lg">
            <BarChart3 size={24} />
          </div>
          {isSidebarOpen && <span className="font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 to-blue-700">EduKPI</span>}
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          <SidebarItem
            icon={<LayoutDashboard size={20} />}
            label="Dashboard"
            active={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
            collapsed={!isSidebarOpen}
          />
          <SidebarItem
            icon={<FileText size={20} />}
            label="Kê khai KPI"
            active={activeTab === 'records'}
            onClick={() => setActiveTab('records')}
            collapsed={!isSidebarOpen}
          />
          {(user.role === 'DEPT_HEAD' || user.role === 'FACULTY_ADMIN') && (
            <SidebarItem
              icon={<CheckSquare size={20} />}
              label="Phê duyệt"
              active={activeTab === 'approvals'}
              onClick={() => setActiveTab('approvals')}
              collapsed={!isSidebarOpen}
            />
          )}
          <SidebarItem
            icon={<BarChart3 size={20} />}
            label="Báo cáo"
            active={activeTab === 'reports'}
            onClick={() => setActiveTab('reports')}
            collapsed={!isSidebarOpen}
          />
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className={cn("flex items-center gap-3 p-3 rounded-xl bg-slate-50 mb-4", !isSidebarOpen && "justify-center")}>
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
              <UserIcon size={20} />
            </div>
            {isSidebarOpen && (
              <div className="overflow-hidden">
                <p className="font-semibold text-sm truncate">{user.full_name}</p>
                <p className="text-xs text-slate-500 truncate">{user.role}</p>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <select
              className={cn("w-full text-xs p-2 rounded border border-slate-200 outline-none", !isSidebarOpen && "hidden")}
              onChange={(e) => handleLoginAs(Number(e.target.value))}
              value={user.id}
            >
              {allUsers.map(u => (
                <option key={u.id} value={u.id}>{u.full_name} ({u.role})</option>
              ))}
            </select>
            <button className={cn("w-full flex items-center gap-3 p-3 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors", !isSidebarOpen && "justify-center")}>
              <LogOut size={20} />
              {isSidebarOpen && <span className="text-sm font-medium">Đăng xuất</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-20 bg-white border-bottom border-slate-200 px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-xl font-bold text-slate-800">
              {activeTab === 'dashboard' && 'Tổng quan hệ thống'}
              {activeTab === 'records' && 'Danh sách kê khai KPI'}
              {activeTab === 'approvals' && 'Phê duyệt minh chứng'}
              {activeTab === 'reports' && 'Báo cáo thống kê'}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsApiKeyModalOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 text-red-600 hover:bg-red-50 rounded-lg text-sm font-semibold transition-colors border border-red-200"
              title="Cài đặt AI"
            >
              <KeyRound size={16} />
              <span className="hidden sm:inline">Lấy API key để sử dụng app</span>
            </button>
            <div className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="text"
                placeholder="Tìm kiếm..."
                className="pl-10 pr-4 py-2 bg-slate-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 w-64 outline-none transition-all"
              />
            </div>
            <button className="p-2 text-slate-500 hover:bg-slate-100 rounded-xl relative transition-colors">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            </button>
            <button
              onClick={() => setIsAiPanelOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl font-semibold text-sm hover:bg-emerald-100 transition-colors"
            >
              <BrainCircuit size={18} />
              <span>AI Assistant</span>
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                {/* Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <StatCard
                    title="Tổng minh chứng"
                    value={stats?.summary.total || 0}
                    icon={<FileText className="text-blue-600" />}
                    trend="+12% so với tháng trước"
                    color="blue"
                  />
                  <StatCard
                    title="Đã phê duyệt"
                    value={stats?.summary.approved || 0}
                    icon={<CheckCircle2 className="text-emerald-600" />}
                    trend="Tỉ lệ 85%"
                    color="emerald"
                  />
                  <StatCard
                    title="Đang chờ duyệt"
                    value={stats?.summary.pending || 0}
                    icon={<Clock className="text-amber-600" />}
                    trend="Cần xử lý gấp"
                    color="amber"
                  />
                  <StatCard
                    title="Bị từ chối"
                    value={stats?.summary.rejected || 0}
                    icon={<XCircle className="text-red-600" />}
                    trend="-2% so với tháng trước"
                    color="red"
                  />
                </div>

                {/* Charts Section */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                    <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                      <BarChart3 size={20} className="text-emerald-600" />
                      Phân bổ KPI theo danh mục
                    </h3>
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats?.byCategory || []}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                          <Tooltip
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                            cursor={{ fill: '#f8fafc' }}
                          />
                          <Bar dataKey="value" fill="#10b981" radius={[4, 4, 0, 0]} barSize={40} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                    <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                      <CheckCircle2 size={20} className="text-blue-600" />
                      Trạng thái phê duyệt
                    </h3>
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: 'Đã duyệt', value: stats?.summary.approved || 0 },
                              { name: 'Chờ duyệt', value: stats?.summary.pending || 0 },
                              { name: 'Từ chối', value: stats?.summary.rejected || 0 }
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={100}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            <Cell fill="#10b981" />
                            <Cell fill="#f59e0b" />
                            <Cell fill="#ef4444" />
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Recent Activity */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-lg font-bold">Hoạt động gần đây</h3>
                    <button onClick={() => setActiveTab('records')} className="text-sm font-semibold text-emerald-600 hover:text-emerald-700">Xem tất cả</button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {records.slice(0, 5).map(record => (
                      <div key={record.id} className="p-6 flex items-center justify-between hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white" style={{ backgroundColor: record.category_color }}>
                            {React.createElement(ICON_MAP[record.category_icon || 'FileText'] || FileText, { size: 20 })}
                          </div>
                          <div>
                            <p className="font-semibold text-sm">{record.title}</p>
                            <p className="text-xs text-slate-500">{record.lecturer_name} • {format(new Date(record.created_at), 'dd/MM/yyyy')}</p>
                          </div>
                        </div>
                        <StatusBadge status={record.status} />
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'records' && (
              <motion.div
                key="records"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input
                        type="text"
                        placeholder="Tìm kiếm minh chứng..."
                        className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 w-80 outline-none"
                      />
                    </div>
                    <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
                      <Filter size={18} />
                      Lọc
                    </button>
                  </div>
                  {user.role === 'LECTURER' && (
                    <button
                      onClick={() => setIsModalOpen(true)}
                      className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all active:scale-95"
                    >
                      <Plus size={20} />
                      Kê khai mới
                    </button>
                  )}
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Tiêu đề & Nội dung</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Danh mục</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Thời kỳ</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Trạng thái</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Điểm</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {records.map(record => (
                        <tr key={record.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-800">{record.title}</span>
                              <span className="text-xs text-slate-500 line-clamp-1">{record.description}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-md flex items-center justify-center text-white" style={{ backgroundColor: record.category_color }}>
                                {React.createElement(ICON_MAP[record.category_icon || 'FileText'] || FileText, { size: 14 })}
                              </div>
                              <span className="text-sm font-medium text-slate-600">{record.category_name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm text-slate-600">{record.period_value}</span>
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={record.status} />
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-bold text-emerald-600">{record.score}</span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button className="p-2 hover:bg-blue-50 text-blue-600 rounded-lg transition-colors">
                                <ExternalLink size={18} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {records.length === 0 && (
                    <div className="py-20 flex flex-col items-center justify-center text-slate-400">
                      <FileText size={48} className="mb-4 opacity-20" />
                      <p>Chưa có dữ liệu kê khai nào.</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'approvals' && (
              <motion.div
                key="approvals"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-6"
              >
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                  <div className="p-6 border-b border-slate-100">
                    <h3 className="text-lg font-bold">Danh sách chờ phê duyệt</h3>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {records.filter(r => r.status === 'PENDING' || (user.role === 'FACULTY_ADMIN' && r.status === 'DEPT_APPROVED')).map(record => (
                      <div key={record.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-slate-50 transition-colors">
                        <div className="flex gap-4">
                          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm" style={{ backgroundColor: record.category_color }}>
                            {React.createElement(ICON_MAP[record.category_icon || 'FileText'] || FileText, { size: 24 })}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-bold text-slate-800">{record.title}</h4>
                              <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full">{record.category_name}</span>
                            </div>
                            <p className="text-sm text-slate-600 mb-2">{record.description}</p>
                            <div className="flex items-center gap-4 text-xs text-slate-400">
                              <span className="flex items-center gap-1"><UserIcon size={14} /> {record.lecturer_name}</span>
                              <span className="flex items-center gap-1"><Calendar size={14} /> {record.period_value}</span>
                              <a href={record.evidence_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-500 hover:underline"><ExternalLink size={14} /> Xem minh chứng</a>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => handleApprove(record.id, 'REJECTED')}
                            className="px-4 py-2 text-red-600 font-bold hover:bg-red-50 rounded-xl transition-colors"
                          >
                            Từ chối
                          </button>
                          <button
                            onClick={() => handleApprove(record.id, 'APPROVED')}
                            className="px-6 py-2 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-100 transition-all active:scale-95"
                          >
                            Phê duyệt
                          </button>
                        </div>
                      </div>
                    ))}
                    {records.filter(r => r.status === 'PENDING' || (user.role === 'FACULTY_ADMIN' && r.status === 'DEPT_APPROVED')).length === 0 && (
                      <div className="py-20 flex flex-col items-center justify-center text-slate-400">
                        <CheckCircle2 size={48} className="mb-4 opacity-20" />
                        <p>Tất cả minh chứng đã được xử lý.</p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* AI Assistant Panel */}
      <AnimatePresence>
        {isAiPanelOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAiPanelOpen(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-emerald-600 text-white">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <BrainCircuit size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold">EduKPI AI Assistant</h3>
                    <p className="text-xs text-emerald-100">Phân tích & Gợi ý thông minh</p>
                  </div>
                </div>
                <button onClick={() => setIsAiPanelOpen(false)} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50">
                {aiChat.length === 0 && (
                  <div className="text-center py-10 space-y-4">
                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                      <BrainCircuit size={32} />
                    </div>
                    <p className="text-slate-500 text-sm px-10">Chào bạn! Tôi có thể giúp bạn phân tích xu hướng KPI, gợi ý cải thiện hiệu suất hoặc tóm tắt báo cáo.</p>
                    <div className="flex flex-wrap gap-2 justify-center px-4">
                      {['Phân tích hiệu suất tháng này', 'Gợi ý cải thiện KPI nghiên cứu', 'Tóm tắt các minh chứng chờ duyệt'].map(q => (
                        <button
                          key={q}
                          onClick={() => { setAiMessage(q); }}
                          className="text-xs px-3 py-2 bg-white border border-slate-200 rounded-full hover:border-emerald-500 hover:text-emerald-600 transition-all shadow-sm"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {aiChat.map((chat, i) => (
                  <div key={i} className={cn("flex", chat.role === 'user' ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[85%] p-4 rounded-2xl text-sm shadow-sm",
                      chat.role === 'user' ? "bg-emerald-600 text-white rounded-tr-none" : "bg-white text-slate-800 rounded-tl-none border border-slate-100"
                    )}>
                      <div className="prose prose-sm max-w-none prose-p:leading-relaxed">
                        <ReactMarkdown>
                          {chat.text}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))}
                {isAiLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white p-4 rounded-2xl rounded-tl-none border border-slate-100 shadow-sm flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin text-emerald-600" />
                      <span className="text-xs text-slate-500">AI đang suy nghĩ...</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 bg-white border-t border-slate-100">
                <div className="relative">
                  <input
                    type="text"
                    value={aiMessage}
                    onChange={(e) => setAiMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAiAsk()}
                    placeholder="Hỏi AI bất cứ điều gì..."
                    className="w-full pl-4 pr-12 py-3 bg-slate-100 border-none rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                  />
                  <button
                    onClick={handleAiAsk}
                    disabled={isAiLoading || !aiMessage.trim()}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:hover:bg-emerald-600 transition-all"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Create Record Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold">Kê khai minh chứng mới</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreateRecord} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-bold text-slate-700">Tiêu đề hoạt động</label>
                      <button
                        type="button"
                        onClick={handleSuggestCategory}
                        disabled={isSuggesting || !formData.title.trim()}
                        className="flex items-center gap-1.5 px-3 py-1 bg-violet-50 text-violet-700 hover:bg-violet-100 rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        {isSuggesting ? <Loader2 size={14} className="animate-spin" /> : <BrainCircuit size={14} />}
                        ✨ Gợi ý danh mục (AI)
                      </button>
                    </div>
                    <input
                      required
                      type="text"
                      value={formData.title}
                      onChange={(e) => {
                        setFormData({ ...formData, title: e.target.value });
                        setSuggestError('');
                        setSuggestSuccess('');
                      }}
                      placeholder="VD: Giảng dạy môn Lập trình Web"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                    />
                    {suggestError && <p className="text-xs text-red-600 font-medium mt-1 flex items-center gap-1"><AlertTriangle size={12} /> {suggestError}</p>}
                    {suggestSuccess && <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1"><CheckCircle2 size={12} /> {suggestSuccess}</p>}
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Danh mục KPI</label>
                    <select
                      required
                      value={formData.category_id}
                      onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                    >
                      <option value="">Chọn danh mục</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Thời kỳ</label>
                    <div className="flex gap-2">
                      <select
                        value={formData.period_type}
                        onChange={(e) => setFormData({ ...formData, period_type: e.target.value as any })}
                        className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                      >
                        <option value="WEEK">Tuần</option>
                        <option value="MONTH">Tháng</option>
                        <option value="YEAR">Năm</option>
                      </select>
                      <input
                        type="text"
                        value={formData.period_value}
                        onChange={(e) => setFormData({ ...formData, period_value: e.target.value })}
                        placeholder="VD: 2024-03"
                        className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700">Điểm tự đánh giá</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.score}
                      onChange={(e) => setFormData({ ...formData, score: Number(e.target.value) })}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Mô tả chi tiết</label>
                  <textarea
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Nhập chi tiết công việc đã thực hiện..."
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700">Link minh chứng số</label>
                  <input
                    type="url"
                    value={formData.evidence_url}
                    onChange={(e) => setFormData({ ...formData, evidence_url: e.target.value })}
                    placeholder="https://drive.google.com/..."
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-6 py-2.5 text-slate-500 font-bold hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="px-8 py-2.5 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-100 transition-all active:scale-95"
                  >
                    Lưu kê khai
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* API Key Modal */}
      <AnimatePresence>
        {isApiKeyModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => {
                if (localStorage.getItem('geminiApiKey')) setIsApiKeyModalOpen(false);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden p-8"
            >
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                  <KeyRound size={32} />
                </div>
              </div>

              <h3 className="text-2xl font-bold text-center mb-2">Cấu hình API Key</h3>
              <p className="text-center text-slate-500 text-sm mb-6">
                Bạn cần có Google Gemini API Key để tùy chỉnh trợ lý AI và tính năng tự động gợi ý.
                <br />
                <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-semibold flex items-center justify-center gap-1 mt-2">
                  Lấy API key tại đây <ExternalLink size={14} />
                </a>
              </p>

              <div className="space-y-4">
                <div>
                  <label className="text-sm font-bold text-slate-700 block mb-2">Google Gemini API Key</label>
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => { setApiKeyInput(e.target.value); setApiError(''); }}
                    placeholder="AIzaSy..."
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all font-mono text-sm"
                  />
                  {apiError && <p className="text-xs text-red-600 mt-2 font-medium flex items-center gap-1"><AlertTriangle size={14} /> {apiError}</p>}
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <p className="text-xs font-bold text-slate-700 mb-2">Cơ chế Model Fallback (Tự động)</p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded-lg border border-emerald-200">1. gemini-3-flash-preview (Default)</span>
                    <span className="px-2 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-lg border border-amber-200">2. gemini-3-pro-preview</span>
                    <span className="px-2 py-1 bg-slate-200 text-slate-700 text-[10px] font-bold rounded-lg border border-slate-300">3. gemini-2.5-flash</span>
                  </div>
                </div>

                <button
                  onClick={handleSaveApiKey}
                  className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95"
                >
                  Lưu cấu hình
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick, collapsed }: { icon: React.ReactNode, label: string, active?: boolean, onClick: () => void, collapsed: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group",
        active
          ? "bg-emerald-600 text-white shadow-md shadow-emerald-100"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
        collapsed && "justify-center"
      )}
    >
      <div className={cn("transition-transform duration-200", active ? "scale-110" : "group-hover:scale-110")}>
        {icon}
      </div>
      {!collapsed && <span className="text-sm font-semibold">{label}</span>}
    </button>
  );
}

function StatCard({ title, value, icon, trend, color }: { title: string, value: number | string, icon: React.ReactNode, trend: string, color: 'blue' | 'emerald' | 'amber' | 'red' }) {
  const colorClasses = {
    blue: "bg-blue-50 text-blue-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600"
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow group">
      <div className="flex items-center justify-between mb-4">
        <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110", colorClasses[color])}>
          {icon}
        </div>
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{title}</span>
      </div>
      <div className="flex items-end justify-between">
        <h4 className="text-3xl font-bold text-slate-800">{value}</h4>
        <p className={cn("text-xs font-medium", color === 'red' ? "text-red-500" : "text-emerald-500")}>{trend}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: KpiRecord['status'] }) {
  const configs = {
    PENDING: { label: 'Chờ duyệt', icon: <Clock size={12} />, className: 'bg-amber-50 text-amber-600 border-amber-100' },
    DEPT_APPROVED: { label: 'BM đã duyệt', icon: <CheckCircle2 size={12} />, className: 'bg-blue-50 text-blue-600 border-blue-100' },
    FACULTY_APPROVED: { label: 'Khoa đã duyệt', icon: <CheckCircle2 size={12} />, className: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
    REJECTED: { label: 'Từ chối', icon: <XCircle size={12} />, className: 'bg-red-50 text-red-600 border-red-100' }
  };

  const config = configs[status];

  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border", config.className)}>
      {config.icon}
      {config.label}
    </span>
  );
}
