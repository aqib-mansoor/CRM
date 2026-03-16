import { useState, useEffect, useCallback, useMemo } from 'react';
import { CRMState, Lead, SmartView, CURRENT_SCHEMA_VERSION, Customer } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { loadState, saveState } from '../lib/storage';

export function useCRM() {
  const { profile } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [smartViews, setSmartViews] = useState<SmartView[]>([]);
  const [activeViewId, setActiveViewId] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  // Load data from localStorage
  useEffect(() => {
    const data = loadState();
    setLeads(data.leads || []);
    setCustomers(data.customers || []);
    setSmartViews(data.smartViews || []);
    setLoading(false);
  }, []);

  // Save data to localStorage whenever it changes
  useEffect(() => {
    if (!loading) {
      saveState({ leads, customers, smartViews, version: CURRENT_SCHEMA_VERSION });
    }
  }, [leads, customers, smartViews, loading]);

  const state: CRMState = useMemo(() => ({
    leads,
    customers,
    smartViews,
    version: CURRENT_SCHEMA_VERSION
  }), [leads, customers, smartViews]);

  const activeView = useMemo(() => 
    state.smartViews.find(v => v.id === activeViewId) || state.smartViews[0],
    [state.smartViews, activeViewId]
  );

  const filteredLeads = useMemo(() => {
    let result = state.leads.filter(l => !l.deletedAt);

    if (activeViewId === 'trash') {
      result = state.leads.filter(l => !!l.deletedAt);
    } else if (activeViewId !== 'all' && activeView) {
      activeView.filters.forEach(f => {
        result = result.filter(l => {
          const val = l[f.field];
          if (val === undefined || val === null) return false;
          
          if (f.operator === 'equals') return String(val).toLowerCase() === String(f.value).toLowerCase();
          if (f.operator === 'contains') return String(val).toLowerCase().includes(String(f.value).toLowerCase());
          if (f.operator === 'greaterThan') return Number(val) > Number(f.value);
          if (f.operator === 'lessThan') return Number(val) < Number(f.value);
          return true;
        });
      });
    }

    return result.sort((a, b) => {
      const field = activeView?.sortBy || 'updatedAt';
      const order = activeView?.sortOrder === 'asc' ? 1 : -1;
      const valA = a[field];
      const valB = b[field];
      
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      
      if (valA < valB) return -1 * order;
      if (valA > valB) return 1 * order;
      return 0;
    });
  }, [state.leads, activeView, activeViewId]);

  const calculateScore = (lead: Partial<Lead>): number => {
    let score = 0;
    const val = lead.value || 0;
    score += Math.min(40, (val / 10000) * 40);
    const statusMap: Record<string, number> = {
      'New': 5, 'Contacted': 10, 'Qualified': 20, 'Proposal': 30, 'Negotiation': 40, 'Closed Won': 60, 'Closed Lost': 0
    };
    score += statusMap[lead.status || 'New'] || 0;
    const activityCount = lead.activities?.length || 0;
    score += Math.min(20, activityCount * 2);
    return Math.min(100, Math.round(score));
  };

  const addLead = useCallback((lead: Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'activities' | 'tags' | 'tasks' | 'score'>) => {
    const score = calculateScore(lead);
    const newLead: Lead = {
      ...lead,
      id: crypto.randomUUID(),
      tags: [],
      activities: [{
        id: crypto.randomUUID(),
        type: 'lead_created',
        description: 'Lead created',
        timestamp: new Date().toISOString()
      }],
      tasks: [],
      score,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    };
    setLeads(prev => [newLead, ...prev]);
    return newLead;
  }, []);

  const updateLead = useCallback((id: string, updates: Partial<Lead>) => {
    setLeads(prev => prev.map(lead => {
      if (lead.id !== id) return lead;

      const newActivities = [...(lead.activities || [])];
      if (updates.status && updates.status !== lead.status) {
        newActivities.push({
          id: crypto.randomUUID(),
          type: 'status_change',
          description: `Status changed from ${lead.status} to ${updates.status}`,
          timestamp: new Date().toISOString()
        });
      }
      
      const updatedLead = {
        ...lead,
        ...updates,
        activities: newActivities,
        updatedAt: new Date().toISOString()
      };

      if (updates.value !== undefined || updates.status) {
        updatedLead.score = calculateScore(updatedLead);
      }

      return updatedLead;
    }));
  }, []);

  const addTask = useCallback((leadId: string, title: string, dueDate: string | null = null) => {
    setLeads(prev => prev.map(lead => {
      if (lead.id !== leadId) return lead;
      const newTask = { id: crypto.randomUUID(), title, completed: false, dueDate };
      return {
        ...lead,
        tasks: [...(lead.tasks || []), newTask],
        updatedAt: new Date().toISOString()
      };
    }));
  }, []);

  const toggleTask = useCallback((leadId: string, taskId: string) => {
    setLeads(prev => prev.map(lead => {
      if (lead.id !== leadId) return lead;
      const updatedTasks = lead.tasks.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t);
      return {
        ...lead,
        tasks: updatedTasks,
        updatedAt: new Date().toISOString()
      };
    }));
  }, []);

  const deleteTask = useCallback((leadId: string, taskId: string) => {
    setLeads(prev => prev.map(lead => {
      if (lead.id !== leadId) return lead;
      const updatedTasks = lead.tasks.filter(t => t.id !== taskId);
      return {
        ...lead,
        tasks: updatedTasks,
        updatedAt: new Date().toISOString()
      };
    }));
  }, []);

  const bulkUpdateLeads = useCallback((ids: string[], updates: Partial<Lead>) => {
    setLeads(prev => prev.map(lead => 
      ids.includes(lead.id) ? { ...lead, ...updates, updatedAt: new Date().toISOString() } : lead
    ));
  }, []);

  const bulkDeleteLeads = useCallback((ids: string[]) => {
    setLeads(prev => prev.map(lead => 
      ids.includes(lead.id) ? { ...lead, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() } : lead
    ));
  }, []);

  const softDeleteLead = useCallback((id: string) => {
    updateLead(id, { deletedAt: new Date().toISOString() });
  }, [updateLead]);

  const restoreLead = useCallback((id: string) => {
    updateLead(id, { deletedAt: null });
  }, [updateLead]);

  const hardDeleteLead = useCallback((id: string) => {
    if (profile?.role !== 'admin') return;
    setLeads(prev => prev.filter(l => l.id !== id));
  }, [profile]);

  const addSmartView = useCallback((view: Omit<SmartView, 'id'>) => {
    const newView = { ...view, id: crypto.randomUUID() };
    setSmartViews(prev => [...prev, newView]);
    return newView;
  }, []);

  const deleteSmartView = useCallback((id: string) => {
    if (id === 'all' || id === 'high-value') return;
    setSmartViews(prev => prev.filter(v => v.id !== id));
    if (activeViewId === id) setActiveViewId('all');
  }, [activeViewId]);

  // Customer Management
  const addCustomer = useCallback((customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>) => {
    const newCustomer: Customer = {
      ...customer,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    };
    setCustomers(prev => [newCustomer, ...prev]);
  }, []);

  const updateCustomer = useCallback((id: string, updates: Partial<Customer>) => {
    setCustomers(prev => prev.map(c => 
      c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
    ));
  }, []);

  const softDeleteCustomer = useCallback((id: string) => {
    updateCustomer(id, { deletedAt: new Date().toISOString() });
  }, [updateCustomer]);

  const restoreCustomer = useCallback((id: string) => {
    updateCustomer(id, { deletedAt: null });
  }, [updateCustomer]);

  const hardDeleteCustomer = useCallback((id: string) => {
    if (profile?.role !== 'admin') return;
    setCustomers(prev => prev.filter(c => c.id !== id));
  }, [profile]);

  return {
    state,
    customers,
    activeViewId,
    activeView,
    setActiveViewId,
    filteredLeads,
    addLead,
    updateLead,
    addTask,
    toggleTask,
    deleteTask,
    bulkUpdateLeads,
    bulkDeleteLeads,
    softDeleteLead,
    restoreLead,
    hardDeleteLead,
    addSmartView,
    deleteSmartView,
    addCustomer,
    updateCustomer,
    softDeleteCustomer,
    restoreCustomer,
    hardDeleteCustomer,
    loading
  };
}
