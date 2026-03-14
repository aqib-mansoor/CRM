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
  User as UserIcon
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
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'kanban' | 'insights' | 'customers'>('table');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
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

  const stats = {
    totalValue: displayedLeads.reduce((sum, l) => sum + l.value, 0),
    avgValue: displayedLeads.length ? displayedLeads.reduce((sum, l) => sum + l.value, 0) / displayedLeads.length : 0,
    wonCount: displayedLeads.filter(l => l.status === 'Closed Won').length,
    conversionRate: displayedLeads.length ? (displayedLeads.filter(l => l.status === 'Closed Won').length / displayedLeads.length) * 100 : 0
  };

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
        "fixed inset-y-0 left-0 z-50 w-64 border-r border-line flex flex-col bg-bg transition-transform duration-300 lg:relative lg:translate-x-0",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-6 border-b border-line">
          <h1 className="text-xl font-bold tracking-tighter flex items-center gap-2">
            <div className="w-6 h-6 bg-ink text-bg flex items-center justify-center text-xs">V</div>
            VERTEX CRM
          </h1>
          <p className="text-[10px] opacity-50 mt-1 font-mono uppercase tracking-widest">Offline-First Workspace</p>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-8">
          <div>
            <h2 className="col-header px-2 mb-2">Workspace</h2>
            <div className="space-y-1">
              <button
                onClick={() => {
                  setActiveViewId('all');
                  setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 text-sm transition-all duration-200",
                  activeViewId === 'all' 
                    ? "bg-ink text-bg shadow-[4px_4px_0px_0px_rgba(20,20,20,0.2)]" 
                    : "hover:bg-ink/5 hover:translate-x-1"
                )}
              >
                <Users size={16} />
                <span>Leads</span>
              </button>
              <button
                onClick={() => {
                  setActiveViewId('customers');
                  setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 text-sm transition-all duration-200",
                  activeViewId === 'customers' 
                    ? "bg-ink text-bg shadow-[4px_4px_0px_0px_rgba(20,20,20,0.2)]" 
                    : "hover:bg-ink/5 hover:translate-x-1"
                )}
              >
                <Target size={16} />
                <span>Customers</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="col-header px-2">Views</h2>
              <button 
                onClick={() => {
                  setIsAddingView(true);
                  setNewViewName('');
                  setNewViewFilters([]);
                }}
                className="p-1 hover:bg-ink hover:text-bg transition-colors"
                title="Create Smart View"
              >
                <Plus size={12} />
              </button>
            </div>
            <div className="space-y-1">
              {state.smartViews.map(view => (
                <div key={view.id} className="group relative">
                  <button
                    onClick={() => {
                      setActiveViewId(view.id);
                      setIsSidebarOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2 text-sm transition-all duration-200",
                      activeViewId === view.id 
                        ? "bg-ink text-bg shadow-[4px_4px_0px_0px_rgba(20,20,20,0.2)]" 
                        : "hover:bg-ink/5 hover:translate-x-1"
                    )}
                  >
                    <LayoutDashboard size={16} />
                    <span className="flex-1 text-left truncate">{view.name}</span>
                  </button>
                  {view.id !== 'all' && view.id !== 'high-value' && userRole === 'admin' && (
                    <button 
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setConfirmation({ id: view.id, type: 'delete-view', name: view.name });
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-all"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="col-header px-2 mb-2">System</h2>
            <div className="space-y-1">
              <button
                onClick={() => {
                  setActiveViewId('trash');
                  setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 text-sm transition-all duration-200",
                  activeViewId === 'trash' 
                    ? "bg-ink text-bg shadow-[4px_4px_0px_0px_rgba(20,20,20,0.2)]" 
                    : "hover:bg-ink/5 hover:translate-x-1"
                )}
              >
                <Trash2 size={16} />
                <span>Trash Can</span>
              </button>
              <button className="w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-ink/5 transition-colors">
                <Settings size={16} />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </nav>

        <div className="p-4 border-t border-line space-y-2">
          <button 
            onClick={handleExportCSV}
            disabled={userRole !== 'admin'}
            className="w-full flex items-center justify-center gap-2 py-2 text-xs border border-line hover:bg-ink hover:text-bg transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Download size={14} /> EXPORT CSV
          </button>
          <label className={cn(
            "w-full flex items-center justify-center gap-2 py-2 text-xs border border-line transition-all cursor-pointer",
            userRole === 'admin' ? "hover:bg-ink hover:text-bg" : "opacity-30 cursor-not-allowed"
          )}>
            <Upload size={14} /> IMPORT CSV
            <input 
              type="file" 
              accept=".csv" 
              className="hidden" 
              onChange={handleImportCSV} 
              disabled={userRole !== 'admin'}
            />
          </label>
        </div>

        <div className="p-4 border-t border-line space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3 px-2 mb-2">
              <div className="w-8 h-8 bg-ink text-bg flex items-center justify-center text-xs font-bold">
                {profile?.displayName?.charAt(0) || profile?.email.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate">{profile?.displayName || 'User'}</p>
                <p className="text-[10px] opacity-40 uppercase tracking-widest font-bold">{profile?.role}</p>
              </div>
            </div>
            <button 
              onClick={() => logout()}
              className="w-full flex items-center justify-center gap-2 py-2 text-xs border border-line hover:bg-red-600 hover:text-white transition-all"
            >
              <LogOut size={14} /> LOGOUT
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden w-full">
        <header className="h-16 border-b border-line flex items-center justify-between px-4 lg:px-6 bg-bg/80 backdrop-blur-md z-10 shadow-sm">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 hover:bg-ink/5 lg:hidden"
            >
              <Menu size={20} />
            </button>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" size={16} />
              <input 
                type="text" 
                placeholder="Search leads, companies, emails..."
                className="w-full pl-10 pr-4 py-2 bg-transparent border-b border-line/20 focus:border-line outline-none text-sm transition-colors"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex bg-ink/5 p-1 rounded-none border border-line mr-2">
              <button 
                onClick={() => setViewMode('table')}
                className={cn(
                  "p-1.5 transition-all",
                  viewMode === 'table' ? "bg-ink text-bg" : "hover:bg-ink/10"
                )}
              >
                <TableIcon size={14} />
              </button>
              <button 
                onClick={() => setViewMode('kanban')}
                className={cn(
                  "p-1.5 transition-all",
                  viewMode === 'kanban' ? "bg-ink text-bg" : "hover:bg-ink/10"
                )}
              >
                <Trello size={14} />
              </button>
              <button 
                onClick={() => setViewMode('insights')}
                className={cn(
                  "p-1.5 transition-all",
                  viewMode === 'insights' ? "bg-ink text-bg" : "hover:bg-ink/10"
                )}
              >
                <PieChartIcon size={14} />
              </button>
            </div>
            <button 
              onClick={() => setIsAddingLead(true)}
              className="flex items-center gap-2 bg-ink text-bg px-4 py-2 text-sm font-bold hover:opacity-90 transition-all active:scale-95 shadow-[4px_4px_0px_0px_rgba(20,20,20,0.2)]"
            >
              <Plus size={16} /> NEW LEAD
            </button>
          </div>
        </header>

        {/* Dashboard Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-line bg-bg/30">
          <div className="p-4 border-r border-line">
            <div className="flex items-center gap-2 opacity-40 mb-1">
              <DollarSign size={12} />
              <span className="text-[10px] uppercase font-bold tracking-widest">Pipeline Value</span>
            </div>
            <div className="text-xl font-mono font-bold">${stats.totalValue.toLocaleString()}</div>
          </div>
          <div className="p-4 border-r border-line">
            <div className="flex items-center gap-2 opacity-40 mb-1">
              <TrendingUp size={12} />
              <span className="text-[10px] uppercase font-bold tracking-widest">Avg. Deal</span>
            </div>
            <div className="text-xl font-mono font-bold">${Math.round(stats.avgValue).toLocaleString()}</div>
          </div>
          <div className="p-4 border-r border-line">
            <div className="flex items-center gap-2 opacity-40 mb-1">
              <CheckCircle2 size={12} />
              <span className="text-[10px] uppercase font-bold tracking-widest">Won Deals</span>
            </div>
            <div className="text-xl font-mono font-bold">{stats.wonCount}</div>
          </div>
          <div className="p-4">
            <div className="flex items-center gap-2 opacity-40 mb-1">
              <TrendingUp size={12} />
              <span className="text-[10px] uppercase font-bold tracking-widest">Conversion</span>
            </div>
            <div className="text-xl font-mono font-bold">{Math.round(stats.conversionRate)}%</div>
          </div>
        </div>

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
          {activeViewId === 'customers' ? (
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
                {customers.filter(c => !c.deletedAt).map(customer => (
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
                
                {customers.filter(c => !c.deletedAt).length === 0 && (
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
            <div className="min-w-full inline-block align-middle">
              <div className="border-b border-line bg-bg sticky top-0 z-10">
                <div className="grid grid-cols-[40px_40px_1.5fr_1fr_1fr_1fr_60px_80px] items-center">
                  <div className="col-header">
                    <input 
                      type="checkbox" 
                      className="accent-ink"
                      checked={selectedLeadIds.length === displayedLeads.length && displayedLeads.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedLeadIds(displayedLeads.map(l => l.id));
                        else setSelectedLeadIds([]);
                      }}
                    />
                  </div>
                  <div className="col-header">#</div>
                  <div className="col-header">Lead Name</div>
                  <div className="col-header hidden md:block">Company</div>
                  <div className="col-header">Value</div>
                  <div className="col-header hidden sm:block">Status</div>
                  <div className="col-header">Score</div>
                  <div className="col-header"></div>
                </div>
              </div>

              <div className="divide-y divide-line/10">
                <AnimatePresence mode="popLayout">
                  {displayedLeads.length === 0 ? (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="p-20 text-center opacity-30 italic font-serif"
                    >
                      No leads found in this view.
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
                          "grid grid-cols-[40px_40px_1.5fr_1fr_1fr_1fr_60px_80px] items-center data-row border-l-2 transition-all duration-200",
                          selectedLeadId === lead.id ? "bg-ink/5 border-ink" : "border-transparent hover:bg-ink/[0.02]"
                        )}
                        onClick={() => setSelectedLeadId(lead.id)}
                      >
                        <div className="data-value" onClick={(e) => e.stopPropagation()}>
                          <input 
                            type="checkbox" 
                            className="accent-ink"
                            checked={selectedLeadIds.includes(lead.id)}
                            onChange={() => toggleLeadSelection(lead.id)}
                          />
                        </div>
                        <div className="data-value opacity-30">{idx + 1}</div>
                        <div className="data-value font-bold truncate">
                          {lead.firstName} {lead.lastName}
                          <div className="text-[10px] font-normal opacity-50 truncate">{lead.email}</div>
                        </div>
                        <div className="data-value hidden md:block truncate">{lead.company}</div>
                        <div className="data-value font-mono">
                          ${lead.value.toLocaleString()}
                        </div>
                        <div className="data-value hidden sm:block">
                          <span className={cn(
                            "px-2 py-0.5 text-[10px] uppercase font-bold border",
                            lead.status === 'Closed Won' ? "border-emerald-600 text-emerald-600" :
                            lead.status === 'Closed Lost' ? "border-red-600 text-red-600" :
                            "border-ink"
                          )}>
                            {lead.status}
                          </span>
                        </div>
                        <div className="data-value font-mono font-bold text-xs">
                          {lead.score}
                        </div>
                        <div className="data-value flex justify-end gap-1">
                          {activeViewId === 'trash' ? (
                            userRole === 'admin' && (
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  setConfirmation({ id: lead.id, type: 'restore-lead', name: `${lead.firstName} ${lead.lastName}` });
                                }}
                                className="p-1.5 hover:bg-ink hover:text-bg transition-all rounded-none"
                                title="Restore"
                              >
                                <Undo2 size={14} />
                              </button>
                            )
                          ) : (
                            userRole === 'admin' && (
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  setConfirmation({ id: lead.id, type: 'delete-lead', name: `${lead.firstName} ${lead.lastName}` });
                                }}
                                className="p-1.5 hover:bg-red-600 hover:text-white transition-all rounded-none"
                                title="Delete"
                              >
                                <Trash2 size={14} />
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
          )}
        </div>
      </main>

      {/* Customer Detail Panel / Editor */}
      {(selectedCustomer || isAddingCustomer) && (
        <>
          <div 
            className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => { 
              setSelectedCustomerId(null); 
              setIsAddingCustomer(false); 
              setIsEditing(false);
              setCustomerEditDraft(null);
            }}
          />
          <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-[500px] border-l border-line bg-bg flex flex-col shadow-2xl lg:relative lg:z-20">
            <div className="p-6 border-b border-line flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h2 className="font-serif italic text-xl">
                  {isAddingCustomer ? 'Create New Customer' : 'Customer Details'}
                </h2>
                {!isAddingCustomer && selectedCustomer && (
                  <div className="flex items-center gap-2">
                    {!isEditing ? (
                      <button 
                        onClick={() => {
                          setIsEditing(true);
                          setCustomerEditDraft(selectedCustomer);
                        }}
                        className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest px-2 py-1 hover:bg-ink/5 transition-colors border border-line"
                      >
                        Edit
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button 
                          onClick={handleSaveCustomer}
                          className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest px-2 py-1 bg-ink text-bg hover:bg-ink/90 transition-colors"
                        >
                          Save
                        </button>
                        <button 
                          onClick={() => {
                            setIsEditing(false);
                            setCustomerEditDraft(null);
                          }}
                          className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest px-2 py-1 border border-line hover:bg-ink/5 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <button 
                onClick={() => { 
                  setSelectedCustomerId(null); 
                  setIsAddingCustomer(false); 
                  setIsEditing(false);
                  setCustomerEditDraft(null);
                }}
                className="p-2 hover:bg-ink/5 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-8">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="col-header p-0 lowercase">First Name</label>
                  <input 
                    type="text" 
                    className={cn(
                      "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                      isEditing ? "focus:border-line" : "cursor-default"
                    )}
                    value={isEditing ? (customerEditDraft?.firstName || '') : (selectedCustomer?.firstName || '')}
                    onChange={(e) => {
                      if (isEditing) setCustomerEditDraft({ ...customerEditDraft, firstName: e.target.value });
                    }}
                    readOnly={!isEditing}
                  />
                </div>
                <div className="space-y-1">
                  <label className="col-header p-0 lowercase">Last Name</label>
                  <input 
                    type="text" 
                    className={cn(
                      "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                      isEditing ? "focus:border-line" : "cursor-default"
                    )}
                    value={isEditing ? (customerEditDraft?.lastName || '') : (selectedCustomer?.lastName || '')}
                    onChange={(e) => {
                      if (isEditing) setCustomerEditDraft({ ...customerEditDraft, lastName: e.target.value });
                    }}
                    readOnly={!isEditing}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="col-header p-0 lowercase">Email Address</label>
                <input 
                  type="email" 
                  className={cn(
                    "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                    isEditing ? "focus:border-line" : "cursor-default"
                  )}
                  value={isEditing ? (customerEditDraft?.email || '') : (selectedCustomer?.email || '')}
                  onChange={(e) => {
                    if (isEditing) setCustomerEditDraft({ ...customerEditDraft, email: e.target.value });
                  }}
                  readOnly={!isEditing}
                />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="col-header p-0 lowercase">Phone</label>
                  <input 
                    type="text" 
                    className={cn(
                      "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                      isEditing ? "focus:border-line" : "cursor-default"
                    )}
                    value={isEditing ? (customerEditDraft?.phone || '') : (selectedCustomer?.phone || '')}
                    onChange={(e) => {
                      if (isEditing) setCustomerEditDraft({ ...customerEditDraft, phone: e.target.value });
                    }}
                    readOnly={!isEditing}
                  />
                </div>
                <div className="space-y-1">
                  <label className="col-header p-0 lowercase">Status</label>
                  <select 
                    className={cn(
                      "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors appearance-none",
                      isEditing ? "focus:border-line" : "cursor-default pointer-events-none"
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

              <div className="space-y-1">
                <label className="col-header p-0 lowercase">Company</label>
                <input 
                  type="text" 
                  className={cn(
                    "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                    isEditing ? "focus:border-line" : "cursor-default"
                  )}
                  value={isEditing ? (customerEditDraft?.company || '') : (selectedCustomer?.company || '')}
                  onChange={(e) => {
                    if (isEditing) setCustomerEditDraft({ ...customerEditDraft, company: e.target.value });
                  }}
                  readOnly={!isEditing}
                />
              </div>

              <div className="space-y-1">
                <label className="col-header p-0 lowercase">Address</label>
                <input 
                  type="text" 
                  className={cn(
                    "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                    isEditing ? "focus:border-line" : "cursor-default"
                  )}
                  value={isEditing ? (customerEditDraft?.address || '') : (selectedCustomer?.address || '')}
                  onChange={(e) => {
                    if (isEditing) setCustomerEditDraft({ ...customerEditDraft, address: e.target.value });
                  }}
                  readOnly={!isEditing}
                />
              </div>

              <div className="space-y-1">
                <label className="col-header p-0 lowercase">Total Spend ($)</label>
                <input 
                  type="number" 
                  className={cn(
                    "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                    isEditing ? "focus:border-line" : "cursor-default"
                  )}
                  value={isEditing ? (customerEditDraft?.totalSpend || 0) : (selectedCustomer?.totalSpend || 0)}
                  onChange={(e) => {
                    if (isEditing) setCustomerEditDraft({ ...customerEditDraft, totalSpend: Number(e.target.value) });
                  }}
                  readOnly={!isEditing}
                />
              </div>

              <div className="space-y-1">
                <label className="col-header p-0 lowercase">Notes</label>
                <textarea 
                  className={cn(
                    "w-full bg-transparent border border-line/20 p-4 outline-none transition-colors min-h-[100px] resize-none",
                    isEditing ? "focus:border-line" : "cursor-default"
                  )}
                  value={isEditing ? (customerEditDraft?.notes || '') : (selectedCustomer?.notes || '')}
                  onChange={(e) => {
                    if (isEditing) setCustomerEditDraft({ ...customerEditDraft, notes: e.target.value });
                  }}
                  readOnly={!isEditing}
                />
              </div>

              {!isAddingCustomer && selectedCustomer && (
                <div className="pt-8 border-t border-line/10 space-y-2">
                  <p className="text-[10px] font-mono opacity-30 uppercase">Customer Since: {format(new Date(selectedCustomer.createdAt), 'yyyy-MM-dd')}</p>
                  <p className="text-[10px] font-mono opacity-30 uppercase">Last Updated: {format(new Date(selectedCustomer.updatedAt), 'yyyy-MM-dd HH:mm')}</p>
                  
                  {userRole === 'admin' && (
                    <button 
                      onClick={() => setConfirmation({ id: selectedCustomer.id, type: 'delete-customer', name: `${selectedCustomer.firstName} ${selectedCustomer.lastName}` })}
                      className="mt-4 text-[10px] uppercase font-bold tracking-widest text-red-600 hover:underline"
                    >
                      Delete Customer Record
                    </button>
                  )}
                </div>
              )}
            </div>

            {isAddingCustomer && (
              <div className="p-8 border-t border-line">
                <button 
                  onClick={handleSaveCustomer}
                  className="w-full bg-ink text-bg py-4 font-bold uppercase tracking-widest hover:opacity-90 transition-all shadow-[8px_8px_0px_0px_rgba(20,20,20,0.2)] active:translate-x-1 active:translate-y-1 active:shadow-none"
                >
                  Create Customer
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
            className="fixed inset-0 bg-ink/50 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => { 
              setSelectedLeadId(null); 
              setIsAddingLead(false); 
              setIsEditing(false);
              setEditDraft(null);
            }}
          />
          <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-[500px] border-l border-line bg-bg flex flex-col shadow-2xl lg:relative lg:z-20">
            <div className="p-6 border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="font-serif italic text-xl">
                {isAddingLead ? 'Create New Lead' : 'Lead Details'}
              </h2>
              {!isAddingLead && selectedLead && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 bg-ink text-bg px-2 py-0.5 text-[10px] font-mono font-bold">
                    <Target size={10} />
                    SCORE: {selectedLead.score}
                  </div>
                  {!isEditing ? (
                    <button 
                      onClick={handleStartEdit}
                      className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest px-2 py-1 hover:bg-ink/5 transition-colors border border-line"
                    >
                      Edit
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={handleSaveEdit}
                        className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest px-2 py-1 bg-ink text-bg hover:bg-ink/90 transition-colors"
                      >
                        Save
                      </button>
                      <button 
                        onClick={handleCancelEdit}
                        className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest px-2 py-1 border border-line hover:bg-ink/5 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
            <button 
              onClick={() => { 
                setSelectedLeadId(null); 
                setIsAddingLead(false); 
                setIsEditing(false);
                setEditDraft(null);
              }}
              className="p-2 hover:bg-ink/5 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-8 space-y-8">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="col-header p-0 lowercase">First Name</label>
                <input 
                  type="text" 
                  className={cn(
                    "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                    isEditing ? "focus:border-line" : "cursor-default"
                  )}
                  value={isEditing ? (editDraft?.firstName || '') : (selectedLead?.firstName || '')}
                  onChange={(e) => {
                    if (isEditing) setEditDraft({ ...editDraft, firstName: e.target.value });
                  }}
                  readOnly={!isEditing}
                  id="firstName"
                />
              </div>
              <div className="space-y-1">
                <label className="col-header p-0 lowercase">Last Name</label>
                <input 
                  type="text" 
                  className={cn(
                    "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                    isEditing ? "focus:border-line" : "cursor-default"
                  )}
                  value={isEditing ? (editDraft?.lastName || '') : (selectedLead?.lastName || '')}
                  onChange={(e) => {
                    if (isEditing) setEditDraft({ ...editDraft, lastName: e.target.value });
                  }}
                  readOnly={!isEditing}
                  id="lastName"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="col-header p-0 lowercase">Email Address</label>
              <input 
                type="email" 
                className={cn(
                  "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                  isEditing ? "focus:border-line" : "cursor-default"
                )}
                value={isEditing ? (editDraft?.email || '') : (selectedLead?.email || '')}
                onChange={(e) => {
                  if (isEditing) setEditDraft({ ...editDraft, email: e.target.value });
                }}
                readOnly={!isEditing}
                id="email"
              />
            </div>

            <div className="space-y-1">
              <label className="col-header p-0 lowercase">Company</label>
              <input 
                type="text" 
                className={cn(
                  "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                  isEditing ? "focus:border-line" : "cursor-default"
                )}
                value={isEditing ? (editDraft?.company || '') : (selectedLead?.company || '')}
                onChange={(e) => {
                  if (isEditing) setEditDraft({ ...editDraft, company: e.target.value });
                }}
                readOnly={!isEditing}
                id="company"
              />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="col-header p-0 lowercase">Value ($)</label>
                <input 
                  type="number" 
                  className={cn(
                    "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors",
                    isEditing ? "focus:border-line" : "cursor-default"
                  )}
                  value={isEditing ? (editDraft?.value || 0) : (selectedLead?.value || 0)}
                  onChange={(e) => {
                    if (isEditing) setEditDraft({ ...editDraft, value: Number(e.target.value) });
                  }}
                  readOnly={!isEditing}
                  id="value"
                />
              </div>
              <div className="space-y-1">
                <label className="col-header p-0 lowercase">Status</label>
                <select 
                  className={cn(
                    "w-full bg-transparent border-b border-line/20 py-2 outline-none transition-colors appearance-none",
                    isEditing ? "focus:border-line" : "cursor-default pointer-events-none"
                  )}
                  value={isEditing ? (editDraft?.status || 'New') : (selectedLead?.status || 'New')}
                  onChange={(e) => {
                    if (isEditing) setEditDraft({ ...editDraft, status: e.target.value as LeadStatus });
                  }}
                  disabled={!isEditing}
                  id="status"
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

            {!isAddingLead && selectedLead && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-line pb-2">
                  <CheckSquare size={14} className="opacity-40" />
                  <h3 className="text-[10px] uppercase font-bold tracking-widest opacity-40">Tasks</h3>
                </div>
                <div className="space-y-2">
                  {(selectedLead.tasks || []).map(task => (
                    <div key={task.id} className="flex items-center gap-3 group">
                      <input 
                        type="checkbox" 
                        checked={task.completed}
                        onChange={() => toggleTask(selectedLead.id, task.id)}
                        className="accent-ink"
                      />
                      <span className={cn("text-sm", task.completed && "line-through opacity-30")}>{task.title}</span>
                    </div>
                  ))}
                  <div className="flex gap-2 mt-4">
                    <input 
                      type="text" 
                      placeholder="Add a task..."
                      className="flex-1 bg-transparent border-b border-line/20 py-1 text-xs outline-none focus:border-line"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newTaskTitle) {
                          addTask(selectedLead.id, newTaskTitle);
                          setNewTaskTitle('');
                        }
                      }}
                    />
                    <button 
                      onClick={() => {
                        if (newTaskTitle) {
                          addTask(selectedLead.id, newTaskTitle);
                          setNewTaskTitle('');
                        }
                      }}
                      className="p-1 hover:bg-ink hover:text-bg transition-all"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="col-header p-0 lowercase">Notes</label>
              <textarea 
                className={cn(
                  "w-full bg-transparent border border-line/20 p-4 outline-none transition-colors min-h-[100px] resize-none",
                  isEditing ? "focus:border-line" : "cursor-default"
                )}
                value={isEditing ? (editDraft?.notes || '') : (selectedLead?.notes || '')}
                onChange={(e) => {
                  if (isEditing) setEditDraft({ ...editDraft, notes: e.target.value });
                }}
                readOnly={!isEditing}
                id="notes"
              />
            </div>

            {!isAddingLead && selectedLead && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-line pb-2">
                  <History size={14} className="opacity-40" />
                  <h3 className="text-[10px] uppercase font-bold tracking-widest opacity-40">Activity Timeline</h3>
                </div>
                <div className="space-y-4">
                  {(selectedLead.activities || []).slice().reverse().map((activity) => (
                    <div key={activity.id} className="relative pl-4 border-l border-line/20">
                      <div className="absolute -left-[5px] top-1 w-2 h-2 bg-ink rounded-full" />
                      <p className="text-xs font-medium leading-tight">{activity.description}</p>
                      <p className="text-[10px] opacity-30 mt-1">{formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!isAddingLead && selectedLead && (
              <div className="pt-8 border-t border-line/10 space-y-2">
                <p className="text-[10px] font-mono opacity-30 uppercase">Created: {format(new Date(selectedLead.createdAt), 'yyyy-MM-dd HH:mm')}</p>
                <p className="text-[10px] font-mono opacity-30 uppercase">Last Sync: {format(new Date(selectedLead.updatedAt), 'yyyy-MM-dd HH:mm')}</p>
              </div>
            )}
          </div>

          {isAddingLead && (
            <div className="p-8 border-t border-line">
              <button 
                onClick={() => {
                  if (editDraft?.firstName && editDraft?.lastName) {
                    const newLead = addLead({ 
                      firstName: editDraft.firstName, 
                      lastName: editDraft.lastName, 
                      email: editDraft.email || '', 
                      phone: '', 
                      company: editDraft.company || '', 
                      value: editDraft.value || 0, 
                      status: (editDraft.status as LeadStatus) || 'New', 
                      notes: editDraft.notes || '' 
                    });
                    setIsAddingLead(false);
                    setSelectedLeadId(newLead.id);
                    toast.success(`Lead created: ${editDraft.firstName} ${editDraft.lastName}`);
                  }
                }}
                className="w-full bg-ink text-bg py-3 font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
              >
                <Save size={18} /> CREATE LEAD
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
