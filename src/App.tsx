import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Trash2, 
  Settings, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  Upload,
  ChevronRight,
  MoreVertical,
  X,
  Save,
  Undo2,
  Menu,
  CheckCircle2,
  AlertCircle,
  Trello,
  Table as TableIcon,
  TrendingUp,
  DollarSign,
  Clock,
  History,
  Tag,
  PieChart as PieChartIcon,
  CheckSquare,
  Target,
  LogOut,
  Loader2,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  User,
  Edit3,
  Calendar,
  Check,
  Eye,
  EyeOff
} from 'lucide-react';
import { useCRM } from './hooks/useCRM';
import { Lead, LeadStatus, Activity, Task, Customer } from './types';
import { cn } from './lib/utils';
import Papa from 'papaparse';
import { format, formatDistanceToNow } from 'date-fns';
import { Toaster, toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { KanbanBoard } from './components/KanbanBoard';
import { useAuth } from './contexts/AuthContext';
import { AuthScreen } from './components/AuthScreen';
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
  Cell
} from 'recharts';

export default function App() {
  const { user, profile, loading: authLoading, logout } = useAuth();
  const { 
    state, 
    customers,
    activeViewId, 
    activeView,
    setActiveViewId, 
    filteredLeads, 
    addLead, 
    updateLead, 
    softDeleteLead, 
    restoreLead,
    hardDeleteLead,
    addSmartView,
    deleteSmartView,
    bulkUpdateLeads,
    bulkDeleteLeads,
    addTask,
    toggleTask,
    deleteTask,
    addCustomer,
    updateCustomer,
    softDeleteCustomer,
    restoreCustomer,
    hardDeleteCustomer,
    loading: crmLoading
  } = useCRM();

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [isAddingLead, setIsAddingLead] = useState(false);
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [isAddingView, setIsAddingView] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmation, setConfirmation] = useState<{ id: string | string[]; type: 'delete-lead' | 'delete-view' | 'restore-lead' | 'bulk-delete' | 'delete-customer'; name: string } | null>(null);
  const [showStats, setShowStats] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'kanban' | 'insights' | 'customers'>('table');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState<Partial<Lead> | null>(null);
  const [customerEditDraft, setCustomerEditDraft] = useState<Partial<Customer> | null>(null);

  const userRole = profile?.role || 'user';

  // New View State
  const [newViewName, setNewViewName] = useState('');
  const [newViewFilters, setNewViewFilters] = useState<{ field: keyof Lead; operator: any; value: any }[]>([]);

  const selectedLead = state.leads.find(l => l.id === selectedLeadId);
  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);

  useEffect(() => {
    if (selectedLeadId && !isAddingLead) {
      setIsEditing(false);
      setEditDraft(null);
    }
  }, [selectedLeadId, isAddingLead]);

  useEffect(() => {
    if (selectedCustomerId && !isAddingCustomer) {
      setIsEditing(false);
      setCustomerEditDraft(null);
    }
  }, [selectedCustomerId, isAddingCustomer]);

  useEffect(() => {
    if (isAddingLead) {
      setIsEditing(true);
      setEditDraft({
        firstName: '',
        lastName: '',
        email: '',
        company: '',
        value: 0,
        status: 'New',
        notes: '',
        phone: ''
      });
    }
  }, [isAddingLead]);

  const handleStartEdit = () => {
    if (selectedLead) {
      setEditDraft({ ...selectedLead });
      setIsEditing(true);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditDraft(null);
  };

  const handleSaveEdit = () => {
    if (selectedLead && editDraft) {
      updateLead(selectedLead.id, editDraft);
      setIsEditing(false);
      setEditDraft(null);
      toast.success('Lead updated successfully');
    }
  };

  const handleSaveCustomer = async () => {
    if (customerEditDraft) {
      try {
        if (isAddingCustomer) {
          await addCustomer(customerEditDraft as Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>);
          toast.success('Customer created successfully');
        } else if (selectedCustomerId) {
          await updateCustomer(selectedCustomerId, customerEditDraft);
          toast.success('Customer updated successfully');
        }
        setIsAddingCustomer(false);
        setSelectedCustomerId(null);
        setIsEditing(false);
        setCustomerEditDraft(null);
      } catch (error) {
        toast.error('Failed to save customer');
      }
    }
  };

  const isOverdue = (date: string) => {
    return new Date(date) < new Date(new Date().setHours(0, 0, 0, 0));
  };

  const handleExportCSV = () => {
    try {
      const csv = Papa.unparse(state.leads);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `vertex_crm_export_${format(new Date(), 'yyyy-MM-dd')}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('Database exported successfully');
    } catch (error) {
      toast.error('Failed to export database');
    }
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const promise = new Promise((resolve, reject) => {
        Papa.parse(file, {
          header: true,
          complete: (results) => {
            let count = 0;
            results.data.forEach((row: any) => {
              if (row.firstName && row.lastName) {
                addLead({
                  firstName: row.firstName,
                  lastName: row.lastName,
                  email: row.email || '',
                  phone: row.phone || '',
                  company: row.company || '',
                  value: Number(row.value) || 0,
                  status: (row.status as LeadStatus) || 'New',
                  notes: row.notes || '',
                });
                count++;
              }
            });
            resolve(count);
          },
          error: (error) => reject(error)
        });
      });

      toast.promise(promise, {
        loading: 'Importing leads...',
        success: (count) => `Successfully imported ${count} leads`,
        error: 'Failed to import CSV'
      });
    }
  };

  const displayedLeads = filteredLeads.filter(l => 
    `${l.firstName} ${l.lastName} ${l.company} ${l.email}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const displayedCustomers = customers.filter(c => 
    `${c.firstName} ${c.lastName} ${c.company} ${c.email}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const chartData = useMemo(() => {
    const statusCounts = displayedLeads.reduce((acc, lead) => {
      acc[lead.status] = (acc[lead.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(statusCounts).map(([name, value]) => ({ name, value }));
  }, [displayedLeads]);

  const valueData = useMemo(() => {
    const stages = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Closed Won'];
    return stages.map(stage => ({
      name: stage,
      value: displayedLeads.filter(l => l.status === stage).reduce((sum, l) => sum + l.value, 0)
    }));
  }, [displayedLeads]);

  const stats = useMemo(() => {
    const leadStats = {
      totalValue: displayedLeads.reduce((sum, l) => sum + l.value, 0),
      avgValue: displayedLeads.length ? displayedLeads.reduce((sum, l) => sum + l.value, 0) / displayedLeads.length : 0,
      wonCount: displayedLeads.filter(l => l.status === 'Closed Won').length,
      conversionRate: displayedLeads.length ? (displayedLeads.filter(l => l.status === 'Closed Won').length / displayedLeads.length) * 100 : 0
    };

    const customerStats = {
      totalSpend: customers.reduce((sum, c) => sum + c.totalSpend, 0),
      activeCount: customers.filter(c => c.status === 'active').length,
      avgSpend: customers.length ? customers.reduce((sum, c) => sum + c.totalSpend, 0) / customers.length : 0,
      totalCount: customers.length
    };

    return { leads: leadStats, customers: customerStats };
  }, [displayedLeads, customers]);

  if (authLoading || crmLoading) {
    return (
      <div className="min-h-screen bg-[#E4E3E0] flex items-center justify-center">
        <Loader2 className="animate-spin opacity-20" size={40} />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen />
        <Toaster position="top-right" expand={false} richColors />
      </>
    );
  }

  const toggleLeadSelection = (id: string) => {
    setSelectedLeadIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = () => {
    if (selectedLeadIds.length === 0) return;
    setConfirmation({
      id: selectedLeadIds,
      type: 'bulk-delete',
      name: `${selectedLeadIds.length} selected leads`
    });
  };

  const COLORS = ['#141414', '#333333', '#555555', '#777777', '#999999', '#bbbbbb'];

  return (
    <div className="flex h-screen overflow-hidden relative bg-bg text-ink selection:bg-ink selection:text-bg">
      <Toaster 
        position="bottom-right" 
        toastOptions={{
          className: 'bg-bg border border-line rounded-none font-mono text-xs uppercase tracking-wider shadow-2xl',
          success: {
            icon: <CheckCircle2 size={14} className="text-emerald-600" />,
          },
          error: {
            icon: <AlertCircle size={14} className="text-red-600" />,
          },
        }}
      />
      {/* Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-72 border-r border-line flex flex-col bg-surface transition-transform duration-300 lg:relative lg:translate-x-0 shadow-xl lg:shadow-none",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-8 border-b border-line">
          <h1 className="text-2xl font-bold tracking-tighter flex items-center gap-3 text-primary">
            <div className="w-8 h-8 bg-primary text-white flex items-center justify-center rounded-xl text-sm font-black shadow-lg shadow-primary/30">V</div>
            VERTEX
          </h1>
          <p className="text-[10px] text-slate-400 mt-2 font-mono uppercase tracking-[0.2em] font-bold">CRM Workspace</p>
        </div>

        <nav className="flex-1 overflow-y-auto p-6 space-y-8">
          <div>
            <h2 className="text-[10px] uppercase font-bold tracking-widest text-slate-400 px-3 mb-4">Main Menu</h2>
            <div className="space-y-1.5">
              <button
                onClick={() => {
                  setViewMode('table');
                  setActiveViewId('all');
                  setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200",
                  viewMode === 'table' && activeViewId === 'all' 
                    ? "bg-primary text-white shadow-lg shadow-primary/20" 
                    : "text-slate-600 hover:bg-slate-100"
                )}
              >
                <Users size={18} />
                <span>Leads</span>
              </button>
              <button
                onClick={() => {
                  setViewMode('customers');
                  setActiveViewId('customers');
                  setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200",
                  viewMode === 'customers' 
                    ? "bg-primary text-white shadow-lg shadow-primary/20" 
                    : "text-slate-600 hover:bg-slate-100"
                )}
              >
                <Target size={18} />
                <span>Customers</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between px-3 mb-4">
              <h2 className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Smart Views</h2>
              <button 
                onClick={() => {
                  setIsAddingView(true);
                  setNewViewName('');
                  setNewViewFilters([]);
                }}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-primary transition-all"
                title="Create Smart View"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="space-y-1.5">
              {state.smartViews.map(view => (
                <div key={view.id} className="group relative">
                  <button
                    onClick={() => {
                      setViewMode('table');
                      setActiveViewId(view.id);
                      setIsSidebarOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200",
                      viewMode === 'table' && activeViewId === view.id 
                        ? "bg-primary/10 text-primary" 
                        : "text-slate-600 hover:bg-slate-100"
                    )}
                  >
                    <LayoutDashboard size={18} className={activeViewId === view.id ? "text-primary" : "text-slate-400"} />
                    <span className="flex-1 text-left truncate">{view.name}</span>
                  </button>
                  {view.id !== 'all' && view.id !== 'high-value' && userRole === 'admin' && (
                    <button 
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setConfirmation({ id: view.id, type: 'delete-view', name: view.name });
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 opacity-0 group-hover:opacity-100 text-slate-400 hover:text-danger transition-all"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-[10px] uppercase font-bold tracking-widest text-slate-400 px-3 mb-4">Maintenance</h2>
            <div className="space-y-1.5">
              <button
                onClick={() => {
                  setViewMode('table');
                  setActiveViewId('trash');
                  setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200",
                  viewMode === 'table' && activeViewId === 'trash' 
                    ? "bg-danger/10 text-danger" 
                    : "text-slate-600 hover:bg-slate-100"
                )}
              >
                <Trash2 size={18} />
                <span>Trash Can</span>
              </button>
            </div>
          </div>
        </nav>

        <div className="p-6 border-t border-line bg-slate-50/50">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 bg-primary/10 text-primary flex items-center justify-center rounded-xl text-sm font-bold border border-primary/20">
              {profile?.displayName?.charAt(0) || profile?.email.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{profile?.displayName || 'User'}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">{profile?.role}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mb-4">
            <button 
              onClick={handleExportCSV}
              disabled={userRole !== 'admin'}
              className="flex items-center justify-center gap-2 py-2 text-[10px] font-bold uppercase tracking-wider border border-line rounded-lg hover:bg-slate-100 transition-all disabled:opacity-30"
            >
              <Download size={12} /> Export
            </button>
            <label className={cn(
              "flex items-center justify-center gap-2 py-2 text-[10px] font-bold uppercase tracking-wider border border-line rounded-lg transition-all cursor-pointer",
              userRole === 'admin' ? "hover:bg-slate-100" : "opacity-30 cursor-not-allowed"
            )}>
              <Upload size={12} /> Import
              <input 
                type="file" 
                accept=".csv" 
                className="hidden" 
                onChange={handleImportCSV} 
                disabled={userRole !== 'admin'}
              />
            </label>
          </div>
          <button 
            onClick={() => logout()}
            className="w-full flex items-center justify-center gap-2 py-3 text-xs font-bold uppercase tracking-widest text-danger border border-danger/20 rounded-xl hover:bg-danger hover:text-white transition-all"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden w-full">
        <header className="h-20 border-b border-line flex items-center justify-between px-6 lg:px-8 bg-surface/80 backdrop-blur-md z-10 sticky top-0">
          <div className="flex items-center gap-4 flex-1 max-w-2xl">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 hover:bg-slate-100 rounded-lg lg:hidden transition-colors"
            >
              <Menu size={20} />
            </button>
            <div className="hidden lg:flex flex-col mr-4">
              <h1 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                {viewMode === 'customers' ? 'Customers' : activeView?.name || 'Leads'}
              </h1>
              <div className="flex items-center gap-2">
                <p className="text-[10px] text-slate-500 font-medium uppercase tracking-tight">
                  {viewMode === 'customers' ? `${displayedCustomers.length} Total` : `${displayedLeads.length} Leads`}
                </p>
                {viewMode === 'table' && activeViewId !== 'all' && activeViewId !== 'trash' && (
                  <span className="flex items-center gap-1 px-1.5 py-0.5 bg-primary/10 text-primary text-[9px] font-bold rounded uppercase tracking-tighter">
                    <Filter size={8} /> Filtered
                  </span>
                )}
              </div>
            </div>
            <div className="relative flex-1 group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={18} />
              <input 
                type="text" 
                placeholder={viewMode === 'customers' ? "Search customers..." : "Search leads, companies..."}
                className="w-full pl-12 pr-4 py-2.5 bg-slate-100/50 border border-transparent focus:border-primary/30 focus:bg-surface rounded-xl outline-none text-sm transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center gap-4 ml-4">
            {viewMode !== 'customers' && (
              <div className="hidden sm:flex bg-slate-100 p-1 rounded-xl border border-line">
                <button 
                  onClick={() => setViewMode('table')}
                  className={cn(
                    "p-2 rounded-lg transition-all",
                    viewMode === 'table' ? "bg-surface text-primary shadow-sm" : "text-slate-500 hover:text-ink"
                  )}
                  title="Table View"
                >
                  <TableIcon size={16} />
                </button>
                <button 
                  onClick={() => setViewMode('kanban')}
                  className={cn(
                    "p-2 rounded-lg transition-all",
                    viewMode === 'kanban' ? "bg-surface text-primary shadow-sm" : "text-slate-500 hover:text-ink"
                  )}
                  title="Kanban Board"
                >
                  <Trello size={16} />
                </button>
                <button 
                  onClick={() => setViewMode('insights')}
                  className={cn(
                    "p-2 rounded-lg transition-all",
                    viewMode === 'insights' ? "bg-surface text-primary shadow-sm" : "text-slate-500 hover:text-ink"
                  )}
                  title="Insights"
                >
                  <PieChartIcon size={16} />
                </button>
              </div>
            )}
            <div className="flex bg-slate-100 p-1 rounded-xl border border-line">
              <button 
                onClick={() => setShowStats(!showStats)}
                className={cn(
                  "p-2 rounded-lg transition-all",
                  showStats ? "bg-surface text-primary shadow-sm" : "text-slate-500 hover:text-ink"
                )}
                title={showStats ? "Hide Stats" : "Show Stats"}
              >
                {showStats ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
            </div>
            <button 
              onClick={() => viewMode === 'customers' ? setIsAddingCustomer(true) : setIsAddingLead(true)}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 text-sm font-semibold rounded-xl hover:bg-primary-hover transition-all active:scale-95 shadow-lg shadow-primary/20"
            >
              <Plus size={18} /> <span className="hidden md:inline">{viewMode === 'customers' ? 'NEW CUSTOMER' : 'NEW LEAD'}</span>
            </button>
          </div>
        </header>

        {/* Dashboard Stats */}
        {showStats && (
          <div className="p-6 lg:p-8 bg-bg/50 border-b border-line">
            <div className="mb-6 flex justify-between items-end">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {profile?.displayName?.split(' ')[0] || 'User'}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {viewMode === 'customers' 
                    ? "Here's an overview of your customer base." 
                    : `Viewing ${activeView?.name || 'Leads'} performance metrics.`}
                </p>
              </div>
              <div className="text-[10px] font-mono uppercase tracking-widest opacity-30">
                Updated {format(new Date(), 'HH:mm')}
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
              {viewMode === 'customers' ? (
                <>
                  <div className="card p-6 flex items-start justify-between group hover:border-primary/30">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-wider text-slate-400 mb-2">Total Revenue</p>
                      <h3 className="text-2xl font-bold text-slate-900">${stats.customers.totalSpend.toLocaleString()}</h3>
                      <div className="mt-2 flex items-center gap-1 text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full w-fit">
                        <TrendingUp size={10} /> +8% vs last month
                      </div>
                    </div>
                    <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-all">
                      <DollarSign size={20} />
                    </div>
                  </div>
                  
                  <div className="card p-6 flex items-start justify-between group hover:border-primary/30">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-wider text-slate-400 mb-2">Avg. Customer Value</p>
                      <h3 className="text-2xl font-bold text-slate-900">${Math.round(stats.customers.avgSpend).toLocaleString()}</h3>
                      <p className="mt-2 text-[10px] text-slate-400 font-medium">Across {stats.customers.totalCount} accounts</p>
                    </div>
                    <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                      <Briefcase size={20} />
                    </div>
                  </div>

                  <div className="card p-6 flex items-start justify-between group hover:border-primary/30">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-wider text-slate-400 mb-2">Active Clients</p>
                      <h3 className="text-2xl font-bold text-slate-900">{stats.customers.activeCount}</h3>
                      <p className="mt-2 text-[10px] text-slate-400 font-medium">Retention rate: 94%</p>
                    </div>
                    <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-all">
                      <CheckCircle2 size={20} />
                    </div>
                  </div>

                  <div className="card p-6 flex items-start justify-between group hover:border-primary/30">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-wider text-slate-400 mb-2">Total Accounts</p>
                      <h3 className="text-2xl font-bold text-slate-900">{stats.customers.totalCount}</h3>
                      <div className="mt-2 flex items-center gap-1 text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full w-fit">
                        <Users size={10} /> {customers.filter(c => formatDistanceToNow(new Date(c.createdAt)).includes('day')).length} new today
                      </div>
                    </div>
                    <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center group-hover:bg-amber-600 group-hover:text-white transition-all">
                      <Target size={20} />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="card p-6 flex items-start justify-between group hover:border-primary/30">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-wider text-slate-400 mb-2">Pipeline Value</p>
                      <h3 className="text-2xl font-bold text-slate-900">${stats.leads.totalValue.toLocaleString()}</h3>
                      <div className="mt-2 flex items-center gap-1 text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full w-fit">
                        <TrendingUp size={10} /> +12% vs last month
                      </div>
                    </div>
                    <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-all">
                      <DollarSign size={20} />
                    </div>
                  </div>
                  
                  <div className="card p-6 flex items-start justify-between group hover:border-primary/30">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-wider text-slate-400 mb-2">Avg. Deal Size</p>
                      <h3 className="text-2xl font-bold text-slate-900">${Math.round(stats.leads.avgValue).toLocaleString()}</h3>
                      <p className="mt-2 text-[10px] text-slate-400 font-medium">Based on {displayedLeads.length} active leads</p>
                    </div>
                    <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                      <Briefcase size={20} />
                    </div>
                  </div>

                  <div className="card p-6 flex items-start justify-between group hover:border-primary/30">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-wider text-slate-400 mb-2">Won Deals</p>
                      <h3 className="text-2xl font-bold text-slate-900">{stats.leads.wonCount}</h3>
                      <p className="mt-2 text-[10px] text-slate-400 font-medium">Success rate: {Math.round(stats.leads.conversionRate)}%</p>
                    </div>
                    <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-all">
                      <CheckCircle2 size={20} />
                    </div>
                  </div>

                  <div className="card p-6 flex items-start justify-between group hover:border-primary/30">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-wider text-slate-400 mb-2">Active Leads</p>
                      <h3 className="text-2xl font-bold text-slate-900">{displayedLeads.length}</h3>
                      <div className="mt-2 flex items-center gap-1 text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full w-fit">
                        <Users size={10} /> {displayedLeads.filter(l => l.status === 'New').length} new this week
                      </div>
                    </div>
                    <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center group-hover:bg-amber-600 group-hover:text-white transition-all">
                      <Target size={20} />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Bulk Actions Bar */}
        <AnimatePresence>
          {selectedLeadIds.length > 0 && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-ink text-bg px-6 py-3 flex items-center justify-between overflow-hidden"
            >
              <div className="text-xs font-bold uppercase tracking-widest">
                {selectedLeadIds.length} Leads Selected
              </div>
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setSelectedLeadIds([])}
                  className="text-[10px] font-bold uppercase hover:underline"
                >
                  Clear
                </button>
                {userRole === 'admin' && (
                  <button 
                    onClick={handleBulkDelete}
                    className="bg-red-600 text-white px-3 py-1 text-[10px] font-bold uppercase hover:bg-red-700 transition-colors"
                  >
                    Delete Selected
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 overflow-auto">
          {viewMode === 'customers' ? (
            <div className="p-8 space-y-8 max-w-7xl mx-auto">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                  <h2 className="text-3xl font-bold tracking-tighter uppercase mb-1">Customer Directory</h2>
                  <p className="text-xs opacity-40 font-mono uppercase tracking-widest">Manage your active and inactive client base</p>
                </div>
                <button 
                  onClick={() => {
                    setIsAddingCustomer(true);
                    setIsEditing(true);
                    setCustomerEditDraft({
                      firstName: '',
                      lastName: '',
                      email: '',
                      phone: '',
                      company: '',
                      address: '',
                      totalSpend: 0,
                      status: 'active',
                      notes: ''
                    });
                  }}
                  className="bg-ink text-bg px-6 py-3 font-bold flex items-center gap-2 hover:opacity-90 transition-all shadow-[8px_8px_0px_0px_rgba(20,20,20,0.2)] active:translate-x-1 active:translate-y-1 active:shadow-none"
                >
                  <Plus size={18} /> ADD NEW CUSTOMER
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                {displayedCustomers.map(customer => (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={customer.id} 
                    className="bg-bg border border-line p-6 hover:shadow-[12px_12px_0px_0px_rgba(20,20,20,1)] transition-all cursor-pointer group relative overflow-hidden"
                    onClick={() => setSelectedCustomerId(customer.id)}
                  >
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-14 h-14 bg-ink text-bg flex items-center justify-center text-xl font-bold border-2 border-ink">
                        {customer.firstName[0]}{customer.lastName[0]}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className={cn(
                          "text-[10px] font-bold uppercase tracking-widest px-2 py-1 border",
                          customer.status === 'active' ? "border-emerald-600 text-emerald-600 bg-emerald-50" : "border-red-600 text-red-600 bg-red-50"
                        )}>
                          {customer.status}
                        </span>
                      </div>
                    </div>
                    
                    <h3 className="text-xl font-bold tracking-tight mb-1 group-hover:underline decoration-2 underline-offset-4">
                      {customer.firstName} {customer.lastName}
                    </h3>
                    <div className="flex items-center gap-2 text-xs opacity-50 mb-6 font-mono">
                      <Briefcase size={12} />
                      {customer.company || 'Private Client'}
                    </div>
                    
                    <div className="space-y-3 mb-8">
                      <div className="flex items-center gap-3 text-xs">
                        <div className="w-6 h-6 rounded-full bg-ink/5 flex items-center justify-center">
                          <Mail size={12} className="opacity-40" />
                        </div>
                        <span className="opacity-70">{customer.email}</span>
                      </div>
                      {customer.phone && (
                        <div className="flex items-center gap-3 text-xs">
                          <div className="w-6 h-6 rounded-full bg-ink/5 flex items-center justify-center">
                            <Phone size={12} className="opacity-40" />
                          </div>
                          <span className="opacity-70">{customer.phone}</span>
                        </div>
                      )}
                      {customer.address && (
                        <div className="flex items-center gap-3 text-xs">
                          <div className="w-6 h-6 rounded-full bg-ink/5 flex items-center justify-center">
                            <MapPin size={12} className="opacity-40" />
                          </div>
                          <span className="opacity-70 truncate">{customer.address}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="pt-6 border-t border-line/10 flex justify-between items-center">
                      <div>
                        <p className="text-[10px] uppercase font-bold tracking-widest opacity-40 mb-1">Lifetime Value</p>
                        <p className="text-lg font-bold font-mono">${customer.totalSpend.toLocaleString()}</p>
                      </div>
                      <ChevronRight size={20} className="opacity-20 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                    </div>
                  </motion.div>
                ))}
                
                {displayedCustomers.length === 0 && (
                  <div className="col-span-full py-20 text-center border-2 border-dashed border-line/20">
                    <Users size={48} className="mx-auto opacity-10 mb-4" />
                    <h3 className="text-lg font-bold opacity-30 uppercase tracking-widest">No customers found</h3>
                    <p className="text-xs opacity-20 mt-2">Start growing your business by adding your first customer.</p>
                  </div>
                )}
              </div>
            </div>
          ) : viewMode === 'insights' ? (
            <div className="p-8 space-y-8 max-w-6xl mx-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="bg-bg border border-line p-6">
                  <h3 className="text-xs font-bold uppercase tracking-widest opacity-40 mb-6">Pipeline Distribution (Count)</h3>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#fff', border: '1px solid #141414', borderRadius: '0' }}
                          itemStyle={{ fontSize: '12px', fontFamily: 'monospace' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-bg border border-line p-6">
                  <h3 className="text-xs font-bold uppercase tracking-widest opacity-40 mb-6">Value by Stage ($)</h3>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={valueData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                        <XAxis 
                          dataKey="name" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fontSize: 10, fontFamily: 'monospace' }}
                        />
                        <YAxis 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fontSize: 10, fontFamily: 'monospace' }}
                        />
                        <Tooltip 
                          cursor={{ fill: '#f5f5f5' }}
                          contentStyle={{ backgroundColor: '#fff', border: '1px solid #141414', borderRadius: '0' }}
                        />
                        <Bar dataKey="value" fill="#141414" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          ) : viewMode === 'kanban' ? (
            <KanbanBoard 
              leads={displayedLeads} 
              onLeadClick={setSelectedLeadId} 
              onStatusChange={updateLead} 
            />
          ) : (
            <div className="px-6 lg:px-8 pb-8">
              <div className="card overflow-hidden">
                <div className="min-w-full inline-block align-middle">
                  <div className="border-b border-line bg-slate-50/50 sticky top-0 z-10">
                    <div className="grid grid-cols-[48px_1.5fr_100px_80px] sm:grid-cols-[48px_48px_1.5fr_1fr_100px_80px] md:grid-cols-[48px_48px_1.5fr_1fr_1fr_1fr_80px_100px] items-center">
                      <div className="col-header flex justify-center">
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 rounded border-line text-primary focus:ring-primary"
                          checked={selectedLeadIds.length === displayedLeads.length && displayedLeads.length > 0}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedLeadIds(displayedLeads.map(l => l.id));
                            else setSelectedLeadIds([]);
                          }}
                        />
                      </div>
                      <div className="col-header text-center hidden sm:block">#</div>
                      <div className="col-header">Lead Name</div>
                      <div className="col-header hidden md:block">Company</div>
                      <div className="col-header hidden sm:block">Value</div>
                      <div className="col-header hidden md:block">Status</div>
                      <div className="col-header text-center">Score</div>
                      <div className="col-header"></div>
                    </div>
                  </div>

                  <div className="divide-y divide-line/10">
                    <AnimatePresence mode="popLayout">
                      {displayedLeads.length === 0 ? (
                        <motion.div 
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="p-24 text-center"
                        >
                          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Users size={32} className="text-slate-300" />
                          </div>
                          <h3 className="text-lg font-bold text-slate-900">No leads found</h3>
                          <p className="text-sm text-slate-500 mt-1">Try adjusting your filters or search terms.</p>
                        </motion.div>
                      ) : (
                        displayedLeads.map((lead, idx) => (
                          <motion.div 
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            key={lead.id} 
                            className={cn(
                              "grid grid-cols-[48px_1.5fr_100px_80px] sm:grid-cols-[48px_48px_1.5fr_1fr_100px_80px] md:grid-cols-[48px_48px_1.5fr_1fr_1fr_1fr_80px_100px] items-center data-row transition-all duration-200",
                              selectedLeadId === lead.id ? "bg-primary/5" : "hover:bg-slate-50"
                            )}
                            onClick={() => setSelectedLeadId(lead.id)}
                          >
                            <div className="data-value flex justify-center" onClick={(e) => e.stopPropagation()}>
                              <input 
                                type="checkbox" 
                                className="w-4 h-4 rounded border-line text-primary focus:ring-primary"
                                checked={selectedLeadIds.includes(lead.id)}
                                onChange={() => toggleLeadSelection(lead.id)}
                              />
                            </div>
                            <div className="data-value text-center text-slate-400 font-mono text-xs hidden sm:block">{idx + 1}</div>
                            <div className="data-value">
                              <div className="font-bold text-slate-900 truncate">{lead.firstName} {lead.lastName}</div>
                              <div className="text-[10px] text-slate-500 truncate md:hidden">{lead.company}</div>
                            </div>
                            <div className="data-value hidden md:block text-slate-600 truncate">{lead.company}</div>
                            <div className="data-value font-bold text-slate-900 hidden sm:block">
                              ${lead.value.toLocaleString()}
                            </div>
                            <div className="data-value hidden md:block">
                              <span className={cn(
                                "status-badge",
                                lead.status === 'Closed Won' ? "border-emerald-200 text-emerald-700 bg-emerald-50" :
                                lead.status === 'Closed Lost' ? "border-red-200 text-red-700 bg-red-50" :
                                lead.status === 'New' ? "border-blue-200 text-blue-700 bg-blue-50" :
                                "border-slate-200 text-slate-700 bg-slate-50"
                              )}>
                                {lead.status}
                              </span>
                            </div>
                            <div className="data-value text-center">
                              <div className={cn(
                                "inline-flex items-center justify-center w-8 h-8 rounded-lg font-bold text-xs",
                                lead.score > 70 ? "bg-emerald-100 text-emerald-700" :
                                lead.score > 40 ? "bg-amber-100 text-amber-700" :
                                "bg-slate-100 text-slate-700"
                              )}>
                                {lead.score}
                              </div>
                            </div>
                            <div className="data-value flex justify-end pr-4 sm:pr-8">
                              {activeViewId === 'trash' ? (
                                userRole === 'admin' && (
                                  <button 
                                    onClick={(e) => { 
                                      e.stopPropagation(); 
                                      setConfirmation({ id: lead.id, type: 'restore-lead', name: `${lead.firstName} ${lead.lastName}` });
                                    }}
                                    className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-all"
                                    title="Restore"
                                  >
                                    <Undo2 size={16} />
                                  </button>
                                )
                              ) : (
                                userRole === 'admin' && (
                                  <button 
                                    onClick={(e) => { 
                                      e.stopPropagation(); 
                                      setConfirmation({ id: lead.id, type: 'delete-lead', name: `${lead.firstName} ${lead.lastName}` });
                                    }}
                                    className="p-2 hover:bg-danger/10 text-danger rounded-lg transition-all"
                                    title="Delete"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )
                              )}
                            </div>
                          </motion.div>
                        ))
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Customer Detail Panel / Editor */}
      {(selectedCustomer || isAddingCustomer) && (
        <>
          <div 
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => { 
              setSelectedCustomerId(null); 
              setIsAddingCustomer(false); 
              setIsEditing(false);
              setCustomerEditDraft(null);
            }}
          />
          <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-[550px] border-l border-line bg-surface flex flex-col shadow-2xl lg:relative lg:z-20">
            <div className="p-6 border-b border-line flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary/10 text-primary flex items-center justify-center rounded-2xl text-xl font-bold border border-primary/20">
                  {isAddingCustomer ? <Plus size={24} /> : (selectedCustomer?.firstName?.charAt(0) || 'C')}
                </div>
                <div>
                  <h2 className="font-bold text-lg text-slate-900">
                    {isAddingCustomer ? 'New Customer' : `${selectedCustomer?.firstName} ${selectedCustomer?.lastName}`}
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    {isAddingCustomer ? 'Create a new customer record' : 'Customer Profile'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!isAddingCustomer && selectedCustomer && (
                  <div className="flex items-center gap-2">
                    {!isEditing ? (
                      <button 
                        onClick={() => {
                          setIsEditing(true);
                          setCustomerEditDraft(selectedCustomer);
                        }}
                        className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-2 hover:bg-slate-100 transition-all border border-line rounded-xl"
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={handleSaveCustomer}
                          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-2 bg-primary text-white hover:bg-primary-hover transition-all rounded-xl shadow-lg shadow-primary/20"
                        >
                          <Save size={14} /> Save
                        </button>
                        <button 
                          onClick={() => {
                            setIsEditing(false);
                            setCustomerEditDraft(null);
                          }}
                          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-2 border border-line hover:bg-slate-100 transition-all rounded-xl"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <button 
                  onClick={() => { 
                    setSelectedCustomerId(null); 
                    setIsAddingCustomer(false); 
                    setIsEditing(false);
                    setCustomerEditDraft(null);
                  }}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-bg/30">
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">First Name</label>
                    <input 
                      type="text" 
                      placeholder="John"
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl px-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (customerEditDraft?.firstName || '') : (selectedCustomer?.firstName || '')}
                      onChange={(e) => {
                        if (isEditing) setCustomerEditDraft({ ...customerEditDraft, firstName: e.target.value });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Last Name</label>
                    <input 
                      type="text" 
                      placeholder="Doe"
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl px-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (customerEditDraft?.lastName || '') : (selectedCustomer?.lastName || '')}
                      onChange={(e) => {
                        if (isEditing) setCustomerEditDraft({ ...customerEditDraft, lastName: e.target.value });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Email Address</label>
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                    <input 
                      type="email" 
                      placeholder="john@example.com"
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (customerEditDraft?.email || '') : (selectedCustomer?.email || '')}
                      onChange={(e) => {
                        if (isEditing) setCustomerEditDraft({ ...customerEditDraft, email: e.target.value });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Phone</label>
                    <div className="relative group">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                      <input 
                        type="text" 
                        placeholder="+1 (555) 000-0000"
                        className={cn(
                          "w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-2.5 outline-none transition-all",
                          isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                        )}
                        value={isEditing ? (customerEditDraft?.phone || '') : (selectedCustomer?.phone || '')}
                        onChange={(e) => {
                          if (isEditing) setCustomerEditDraft({ ...customerEditDraft, phone: e.target.value });
                        }}
                        readOnly={!isEditing}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Status</label>
                    <select 
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl px-4 py-2.5 outline-none transition-all appearance-none",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default pointer-events-none"
                      )}
                      value={isEditing ? (customerEditDraft?.status || 'active') : (selectedCustomer?.status || 'active')}
                      onChange={(e) => {
                        if (isEditing) setCustomerEditDraft({ ...customerEditDraft, status: e.target.value as 'active' | 'inactive' });
                      }}
                      disabled={!isEditing}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Company</label>
                  <div className="relative group">
                    <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                    <input 
                      type="text" 
                      placeholder="Acme Corp"
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (customerEditDraft?.company || '') : (selectedCustomer?.company || '')}
                      onChange={(e) => {
                        if (isEditing) setCustomerEditDraft({ ...customerEditDraft, company: e.target.value });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Address</label>
                  <div className="relative group">
                    <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                    <input 
                      type="text" 
                      placeholder="123 Main St, City, Country"
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (customerEditDraft?.address || '') : (selectedCustomer?.address || '')}
                      onChange={(e) => {
                        if (isEditing) setCustomerEditDraft({ ...customerEditDraft, address: e.target.value });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Total Spend ($)</label>
                  <div className="relative group">
                    <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                    <input 
                      type="number" 
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (customerEditDraft?.totalSpend || 0) : (selectedCustomer?.totalSpend || 0)}
                      onChange={(e) => {
                        if (isEditing) setCustomerEditDraft({ ...customerEditDraft, totalSpend: Number(e.target.value) });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Notes</label>
                  <textarea 
                    placeholder="Add any additional information about this customer..."
                    className={cn(
                      "w-full bg-surface border border-line rounded-xl p-4 outline-none transition-all min-h-[120px] resize-none",
                      isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                    )}
                    value={isEditing ? (customerEditDraft?.notes || '') : (selectedCustomer?.notes || '')}
                    onChange={(e) => {
                      if (isEditing) setCustomerEditDraft({ ...customerEditDraft, notes: e.target.value });
                    }}
                    readOnly={!isEditing}
                  />
                </div>
              </div>

              {!isAddingCustomer && selectedCustomer && (
                <div className="pt-8 border-t border-line space-y-4">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    <div className="flex items-center gap-2">
                      <Calendar size={12} /> Customer Since: {format(new Date(selectedCustomer.createdAt), 'MMM d, yyyy')}
                    </div>
                    <div className="flex items-center gap-2">
                      <History size={12} /> Updated: {formatDistanceToNow(new Date(selectedCustomer.updatedAt), { addSuffix: true })}
                    </div>
                  </div>
                  
                  {userRole === 'admin' && (
                    <button 
                      onClick={() => setConfirmation({ id: selectedCustomer.id, type: 'delete-customer', name: `${selectedCustomer.firstName} ${selectedCustomer.lastName}` })}
                      className="flex items-center gap-2 text-[10px] uppercase font-bold tracking-widest text-danger hover:underline transition-all"
                    >
                      <Trash2 size={12} /> Permanently Delete Record
                    </button>
                  )}
                </div>
              )}
            </div>

            {isAddingCustomer && (
              <div className="p-8 border-t border-line bg-surface">
                <button 
                  onClick={handleSaveCustomer}
                  className="w-full bg-primary text-white py-4 rounded-2xl font-bold uppercase tracking-widest hover:bg-primary-hover transition-all shadow-lg shadow-primary/20 active:scale-[0.98]"
                >
                  Create Customer Record
                </button>
              </div>
            )}
          </aside>
        </>
      )}

      {/* Detail Panel / Editor */}
      {(selectedLead || isAddingLead) && (
        <>
          <div 
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => { 
              setSelectedLeadId(null); 
              setIsAddingLead(false); 
              setIsEditing(false);
              setEditDraft(null);
            }}
          />
          <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-[650px] border-l border-line bg-surface flex flex-col shadow-2xl lg:relative lg:z-20">
            <div className="p-6 border-b border-line flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary/10 text-primary flex items-center justify-center rounded-2xl text-xl font-bold border border-primary/20">
                  {isAddingLead ? <Plus size={24} /> : (selectedLead?.firstName?.charAt(0) || 'L')}
                </div>
                <div>
                  <h2 className="font-bold text-lg text-slate-900">
                    {isAddingLead ? 'New Lead' : `${selectedLead?.firstName} ${selectedLead?.lastName}`}
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    {isAddingLead ? 'Create a new lead opportunity' : 'Lead Opportunity'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!isAddingLead && selectedLead && (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1 rounded-full text-[10px] font-bold border border-primary/20">
                      <Target size={12} />
                      SCORE: {selectedLead.score}
                    </div>
                    {!isEditing ? (
                      <button 
                        onClick={handleStartEdit}
                        className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-2 hover:bg-slate-100 transition-all border border-line rounded-xl"
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={handleSaveEdit}
                          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-2 bg-primary text-white hover:bg-primary-hover transition-all rounded-xl shadow-lg shadow-primary/20"
                        >
                          <Save size={14} /> Save
                        </button>
                        <button 
                          onClick={handleCancelEdit}
                          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-2 border border-line hover:bg-slate-100 transition-all rounded-xl"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <button 
                  onClick={() => { 
                    setSelectedLeadId(null); 
                    setIsAddingLead(false); 
                    setIsEditing(false);
                    setEditDraft(null);
                  }}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-10 bg-bg/30">
              {/* Basic Info Section */}
              <section className="space-y-6">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-4">
                  <User size={14} /> Basic Information
                </div>
                
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">First Name</label>
                    <input 
                      type="text" 
                      placeholder="Jane"
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl px-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (editDraft?.firstName || '') : (selectedLead?.firstName || '')}
                      onChange={(e) => {
                        if (isEditing) setEditDraft({ ...editDraft, firstName: e.target.value });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Last Name</label>
                    <input 
                      type="text" 
                      placeholder="Smith"
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl px-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (editDraft?.lastName || '') : (selectedLead?.lastName || '')}
                      onChange={(e) => {
                        if (isEditing) setEditDraft({ ...editDraft, lastName: e.target.value });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Email Address</label>
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                    <input 
                      type="email" 
                      placeholder="jane@company.com"
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (editDraft?.email || '') : (selectedLead?.email || '')}
                      onChange={(e) => {
                        if (isEditing) setEditDraft({ ...editDraft, email: e.target.value });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Company</label>
                    <div className="relative group">
                      <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                      <input 
                        type="text" 
                        placeholder="Tech Solutions Inc"
                        className={cn(
                          "w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-2.5 outline-none transition-all",
                          isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                        )}
                        value={isEditing ? (editDraft?.company || '') : (selectedLead?.company || '')}
                        onChange={(e) => {
                          if (isEditing) setEditDraft({ ...editDraft, company: e.target.value });
                        }}
                        readOnly={!isEditing}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Status</label>
                    <select 
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl px-4 py-2.5 outline-none transition-all appearance-none",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default pointer-events-none"
                      )}
                      value={isEditing ? (editDraft?.status || 'New') : (selectedLead?.status || 'New')}
                      onChange={(e) => {
                        if (isEditing) setEditDraft({ ...editDraft, status: e.target.value as LeadStatus });
                      }}
                      disabled={!isEditing}
                    >
                      <option value="New">New</option>
                      <option value="Contacted">Contacted</option>
                      <option value="Qualified">Qualified</option>
                      <option value="Proposal">Proposal</option>
                      <option value="Negotiation">Negotiation</option>
                      <option value="Closed Won">Closed Won</option>
                      <option value="Closed Lost">Closed Lost</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 ml-1">Value ($)</label>
                  <div className="relative group">
                    <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" size={16} />
                    <input 
                      type="number" 
                      className={cn(
                        "w-full bg-surface border border-line rounded-xl pl-11 pr-4 py-2.5 outline-none transition-all",
                        isEditing ? "focus:border-primary focus:ring-4 focus:ring-primary/5" : "bg-slate-50/50 cursor-default"
                      )}
                      value={isEditing ? (editDraft?.value || 0) : (selectedLead?.value || 0)}
                      onChange={(e) => {
                        if (isEditing) setEditDraft({ ...editDraft, value: Number(e.target.value) });
                      }}
                      readOnly={!isEditing}
                    />
                  </div>
                </div>
              </section>

              {/* Tasks Section */}
              {!isAddingLead && selectedLead && (
                <section className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                      <CheckSquare size={14} /> Tasks & Follow-ups
                    </div>
                    <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                      {(selectedLead.tasks || []).filter(t => !t.completed).length} Pending
                    </span>
                  </div>

                  <div className="space-y-3">
                    {(selectedLead.tasks || []).map(task => {
                      const overdue = task.dueDate && !task.completed && isOverdue(task.dueDate);
                      return (
                        <div key={task.id} className={cn(
                          "group flex items-start gap-3 p-4 rounded-2xl border transition-all",
                          task.completed ? "bg-slate-50/50 border-line opacity-60" : "bg-surface border-line hover:border-primary/30 hover:shadow-md",
                          overdue && "border-danger/20 bg-danger/5"
                        )}>
                          <button 
                            onClick={() => toggleTask(selectedLead.id, task.id)}
                            className={cn(
                              "mt-0.5 w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-all",
                              task.completed ? "bg-primary border-primary text-white" : "border-slate-300 hover:border-primary"
                            )}
                          >
                            {task.completed && <Check size={12} strokeWidth={3} />}
                          </button>
                          <div className="flex-1 min-w-0">
                            <p className={cn(
                              "text-sm font-medium transition-all",
                              task.completed ? "line-through text-slate-400" : "text-slate-700"
                            )}>
                              {task.title}
                            </p>
                            {task.dueDate && (
                              <div className={cn(
                                "flex items-center gap-1.5 mt-1 text-[10px] font-bold uppercase tracking-wider",
                                overdue ? "text-danger" : "text-slate-400"
                              )}>
                                <Calendar size={10} />
                                Due: {format(new Date(task.dueDate), 'MMM d, yyyy')}
                                {overdue && <span className="ml-1 px-1.5 py-0.5 bg-danger text-white rounded-md text-[8px]">Overdue</span>}
                              </div>
                            )}
                          </div>
                          <button 
                            onClick={() => deleteTask(selectedLead.id, task.id)}
                            className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-danger/10 text-danger rounded-lg transition-all"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}

                    <div className="pt-2">
                      <div className="flex gap-2">
                        <div className="flex-1 space-y-2">
                          <input 
                            type="text" 
                            placeholder="Add a new task..."
                            className="w-full bg-surface border border-line rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary transition-all"
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && newTaskTitle) {
                                addTask(selectedLead.id, newTaskTitle, newTaskDueDate || null);
                                setNewTaskTitle('');
                                setNewTaskDueDate('');
                              }
                            }}
                          />
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                              <input 
                                type="date"
                                className="w-full bg-surface border border-line rounded-xl pl-9 pr-4 py-2 text-xs outline-none focus:border-primary transition-all"
                                value={newTaskDueDate}
                                onChange={(e) => setNewTaskDueDate(e.target.value)}
                              />
                            </div>
                            <button 
                              onClick={() => {
                                if (newTaskTitle) {
                                  addTask(selectedLead.id, newTaskTitle, newTaskDueDate || null);
                                  setNewTaskTitle('');
                                  setNewTaskDueDate('');
                                }
                              }}
                              disabled={!newTaskTitle.trim()}
                              className="bg-primary text-white px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-primary-hover disabled:opacity-50 transition-all shadow-md shadow-primary/10"
                            >
                              Add Task
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Activity Section */}
              {!isAddingLead && selectedLead && (
                <section className="space-y-6">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    <History size={14} /> Activity History
                  </div>
                  
                  <div className="relative space-y-6 before:absolute before:inset-y-0 before:left-4 before:w-px before:bg-line">
                    {(selectedLead.activities || []).map((activity, idx) => (
                      <div key={idx} className="relative pl-10">
                        <div className="absolute left-2 top-1 w-4 h-4 rounded-full bg-surface border-2 border-primary z-10 shadow-sm" />
                        <div className="bg-surface border border-line p-4 rounded-2xl shadow-sm hover:shadow-md transition-all">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                              {activity.type}
                            </span>
                            <span className="text-[10px] font-medium text-slate-400">
                              {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {activity.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Footer Info */}
              {!isAddingLead && selectedLead && (
                <div className="pt-8 border-t border-line space-y-4">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    <div className="flex items-center gap-2">
                      <Calendar size={12} /> Created: {format(new Date(selectedLead.createdAt), 'MMM d, yyyy')}
                    </div>
                    <div className="flex items-center gap-2">
                      <History size={12} /> Last Update: {formatDistanceToNow(new Date(selectedLead.updatedAt), { addSuffix: true })}
                    </div>
                  </div>
                  
                  {userRole === 'admin' && (
                    <button 
                      onClick={() => setConfirmation({ id: selectedLead.id, type: 'delete-lead', name: `${selectedLead.firstName} ${selectedLead.lastName}` })}
                      className="flex items-center gap-2 text-[10px] uppercase font-bold tracking-widest text-danger hover:underline transition-all"
                    >
                      <Trash2 size={12} /> Permanently Delete Opportunity
                    </button>
                  )}
                </div>
              )}
            </div>

            {isAddingLead && (
              <div className="p-8 border-t border-line bg-surface">
                <button 
                  onClick={handleSaveEdit}
                  className="w-full bg-primary text-white py-4 rounded-2xl font-bold uppercase tracking-widest hover:bg-primary-hover transition-all shadow-lg shadow-primary/20 active:scale-[0.98]"
                >
                  Create Lead Opportunity
                </button>
              </div>
            )}
          </aside>

        </>
      )}

      {/* Smart View Modal */}
      {isAddingView && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-bg border border-line w-full max-w-lg shadow-2xl">
            <div className="p-6 border-b border-line flex items-center justify-between">
              <h2 className="font-serif italic text-xl">Build Smart View</h2>
              <button onClick={() => setIsAddingView(false)} className="p-2 hover:bg-ink/5">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-8 space-y-6">
              <div className="space-y-1">
                <label className="col-header p-0 lowercase">View Name</label>
                <input 
                  type="text" 
                  placeholder="e.g., London High Value"
                  className="w-full bg-transparent border-b border-line/20 py-2 outline-none focus:border-line transition-colors"
                  value={newViewName}
                  onChange={(e) => setNewViewName(e.target.value)}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="col-header p-0 lowercase">Filters</label>
                  <button 
                    onClick={() => setNewViewFilters([...newViewFilters, { field: 'firstName', operator: 'contains', value: '' }])}
                    className="text-[10px] font-bold uppercase border border-line px-2 py-1 hover:bg-ink hover:text-bg transition-all"
                  >
                    + Add Filter
                  </button>
                </div>
                
                <div className="space-y-3 max-h-[200px] overflow-y-auto pr-2">
                  {newViewFilters.map((filter, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select 
                        className="flex-1 bg-transparent border-b border-line/20 py-1 text-xs outline-none"
                        value={filter.field}
                        onChange={(e) => {
                          const updated = [...newViewFilters];
                          updated[idx].field = e.target.value as keyof Lead;
                          setNewViewFilters(updated);
                        }}
                      >
                        <option value="firstName">First Name</option>
                        <option value="lastName">Last Name</option>
                        <option value="company">Company</option>
                        <option value="status">Status</option>
                        <option value="value">Value</option>
                        <option value="email">Email</option>
                      </select>
                      
                      <select 
                        className="w-24 bg-transparent border-b border-line/20 py-1 text-xs outline-none"
                        value={filter.operator}
                        onChange={(e) => {
                          const updated = [...newViewFilters];
                          updated[idx].operator = e.target.value as any;
                          setNewViewFilters(updated);
                        }}
                      >
                        <option value="contains">Contains</option>
                        <option value="equals">Equals</option>
                        <option value="greaterThan">Greater Than</option>
                        <option value="lessThan">Less Than</option>
                      </select>

                      <input 
                        type="text"
                        placeholder="Value"
                        className="flex-1 bg-transparent border-b border-line/20 py-1 text-xs outline-none"
                        value={filter.value}
                        onChange={(e) => {
                          const updated = [...newViewFilters];
                          updated[idx].value = e.target.value;
                          setNewViewFilters(updated);
                        }}
                      />

                      <button 
                        onClick={() => setNewViewFilters(newViewFilters.filter((_, i) => i !== idx))}
                        className="p-1 hover:text-red-500"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  {newViewFilters.length === 0 && (
                    <p className="text-xs opacity-30 italic">No filters added. This view will show all leads.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="p-8 border-t border-line">
              <button 
                disabled={!newViewName}
                onClick={() => {
                  addSmartView({
                    name: newViewName,
                    filters: newViewFilters,
                    sortBy: 'updatedAt',
                    sortOrder: 'desc'
                  });
                  setIsAddingView(false);
                  toast.success(`Smart View created: ${newViewName}`);
                }}
                className="w-full bg-ink text-bg py-3 font-bold hover:opacity-90 transition-opacity disabled:opacity-30"
              >
                SAVE SMART VIEW
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmation && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-bg border border-line w-full max-w-sm shadow-2xl p-8 space-y-6">
            <div className="space-y-2">
              <h2 className="font-serif italic text-xl">
                {confirmation.type === 'restore-lead' ? 'Confirm Restore' : confirmation.type === 'bulk-delete' ? 'Confirm Bulk Deletion' : 'Confirm Deletion'}
              </h2>
              <p className="text-sm opacity-70">
                Are you sure you want to {confirmation.type === 'restore-lead' ? 'restore' : 'delete'} <span className="font-bold">"{confirmation.name}"</span>? 
                {(confirmation.type === 'delete-lead' || confirmation.type === 'bulk-delete') && ' This will move the leads to the Trash Can.'}
                {confirmation.type === 'delete-view' && ' This action cannot be undone.'}
                {confirmation.type === 'restore-lead' && ' This will move the lead back to your active lists.'}
              </p>
            </div>
            
            <div className="flex gap-3 pt-4">
              <button 
                onClick={() => setConfirmation(null)}
                className="flex-1 border border-line py-2 text-xs font-bold hover:bg-ink/5 transition-colors"
              >
                CANCEL
              </button>
              <button 
                onClick={() => {
                  if (confirmation.type === 'delete-lead') {
                    softDeleteLead(confirmation.id as string);
                    toast.success(`Moved ${confirmation.name} to Trash`);
                  } else if (confirmation.type === 'bulk-delete') {
                    bulkDeleteLeads(confirmation.id as string[]);
                    toast.success(`Moved ${selectedLeadIds.length} leads to Trash`);
                    setSelectedLeadIds([]);
                  } else if (confirmation.type === 'delete-view') {
                    deleteSmartView(confirmation.id as string);
                    toast.success(`Deleted view: ${confirmation.name}`);
                  } else if (confirmation.type === 'restore-lead') {
                    restoreLead(confirmation.id as string);
                    toast.success(`Restored ${confirmation.name}`);
                  } else if (confirmation.type === 'delete-customer') {
                    hardDeleteCustomer(confirmation.id as string);
                    toast.success(`Permanently deleted customer: ${confirmation.name}`);
                    setSelectedCustomerId(null);
                  }
                  setConfirmation(null);
                }}
                className={cn(
                  "flex-1 py-2 text-xs font-bold transition-colors",
                  confirmation.type === 'restore-lead' 
                    ? "bg-ink text-bg hover:opacity-90" 
                    : "bg-red-600 text-white hover:bg-red-700"
                )}
              >
                {confirmation.type === 'restore-lead' ? 'CONFIRM RESTORE' : 'CONFIRM DELETE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
