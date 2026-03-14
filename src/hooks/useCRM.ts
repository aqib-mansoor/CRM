import { useState, useEffect, useCallback, useMemo } from 'react';
import { CRMState, Lead, SmartView, CURRENT_SCHEMA_VERSION, Customer } from '../types';
import { db, auth } from '../firebase';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  query, 
  where,
  serverTimestamp,
  orderBy,
  setDoc
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';

export function useCRM() {
  const { profile } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [smartViews, setSmartViews] = useState<SmartView[]>([
    { id: 'all', name: 'All Leads', filters: [], sortBy: 'updatedAt', sortOrder: 'desc' },
    { id: 'high-value', name: 'High Value (>$5k)', filters: [{ field: 'value', operator: 'greaterThan', value: 5000 }], sortBy: 'value', sortOrder: 'desc' }
  ]);
  const [activeViewId, setActiveViewId] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  // Sync Leads from Firestore
  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, 'leads'), orderBy('updatedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const leadsData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
      })) as Lead[];
      setLeads(leadsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Sync Customers from Firestore
  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, 'customers'), orderBy('updatedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const customersData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
      })) as Customer[];
      setCustomers(customersData);
    });

    return () => unsubscribe();
  }, []);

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
    } else {
      activeView.filters.forEach(f => {
        result = result.filter(l => {
          const val = l[f.field];
          if (f.operator === 'equals') return val === f.value;
          if (f.operator === 'contains') return String(val).toLowerCase().includes(String(f.value).toLowerCase());
          if (f.operator === 'greaterThan') return Number(val) > Number(f.value);
          if (f.operator === 'lessThan') return Number(val) < Number(f.value);
          return true;
        });
      });
    }

    return result.sort((a, b) => {
      const field = activeView.sortBy;
      const order = activeView.sortOrder === 'asc' ? 1 : -1;
      if (a[field]! < b[field]!) return -1 * order;
      if (a[field]! > b[field]!) return 1 * order;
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

  const addLead = useCallback(async (lead: Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'activities' | 'tags' | 'tasks' | 'score'>) => {
    const score = calculateScore(lead);
    const newLeadData = {
      ...lead,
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
    await addDoc(collection(db, 'leads'), newLeadData);
  }, []);

  const updateLead = useCallback(async (id: string, updates: Partial<Lead>) => {
    const leadRef = doc(db, 'leads', id);
    const lead = leads.find(l => l.id === id);
    if (!lead) return;

    const newActivities = [...(lead.activities || [])];
    if (updates.status && updates.status !== lead.status) {
      newActivities.push({
        id: crypto.randomUUID(),
        type: 'status_change',
        description: `Status changed from ${lead.status} to ${updates.status}`,
        timestamp: new Date().toISOString()
      });
    }
    
    const updatedData = {
      ...updates,
      activities: newActivities,
      updatedAt: new Date().toISOString()
    };

    // Recalculate score if needed
    if (updates.value !== undefined || updates.status) {
      updatedData.score = calculateScore({ ...lead, ...updates });
    }

    await updateDoc(leadRef, updatedData);
  }, [leads]);

  const addTask = useCallback(async (leadId: string, title: string) => {
    const lead = leads.find(l => l.id === leadId);
    if (!lead) return;
    const newTask = { id: crypto.randomUUID(), title, completed: false, dueDate: null };
    await updateDoc(doc(db, 'leads', leadId), {
      tasks: [...(lead.tasks || []), newTask],
      updatedAt: new Date().toISOString()
    });
  }, [leads]);

  const toggleTask = useCallback(async (leadId: string, taskId: string) => {
    const lead = leads.find(l => l.id === leadId);
    if (!lead) return;
    const updatedTasks = lead.tasks.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t);
    await updateDoc(doc(db, 'leads', leadId), {
      tasks: updatedTasks,
      updatedAt: new Date().toISOString()
    });
  }, [leads]);

  const bulkUpdateLeads = useCallback(async (ids: string[], updates: Partial<Lead>) => {
    const promises = ids.map(id => updateDoc(doc(db, 'leads', id), { ...updates, updatedAt: new Date().toISOString() }));
    await Promise.all(promises);
  }, []);

  const bulkDeleteLeads = useCallback(async (ids: string[]) => {
    const promises = ids.map(id => updateDoc(doc(db, 'leads', id), { deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }));
    await Promise.all(promises);
  }, []);

  const softDeleteLead = useCallback(async (id: string) => {
    await updateLead(id, { deletedAt: new Date().toISOString() });
  }, [updateLead]);

  const restoreLead = useCallback(async (id: string) => {
    await updateLead(id, { deletedAt: null });
  }, [updateLead]);

  const hardDeleteLead = useCallback(async (id: string) => {
    if (profile?.role !== 'admin') return;
    await deleteDoc(doc(db, 'leads', id));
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
  const addCustomer = useCallback(async (customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>) => {
    const newCustomerData = {
      ...customer,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    };
    await addDoc(collection(db, 'customers'), newCustomerData);
  }, []);

  const updateCustomer = useCallback(async (id: string, updates: Partial<Customer>) => {
    const customerRef = doc(db, 'customers', id);
    await updateDoc(customerRef, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  }, []);

  const softDeleteCustomer = useCallback(async (id: string) => {
    await updateCustomer(id, { deletedAt: new Date().toISOString() });
  }, [updateCustomer]);

  const restoreCustomer = useCallback(async (id: string) => {
    await updateCustomer(id, { deletedAt: null });
  }, [updateCustomer]);

  const hardDeleteCustomer = useCallback(async (id: string) => {
    if (profile?.role !== 'admin') return;
    await deleteDoc(doc(db, 'customers', id));
  }, [profile]);

  return {
    state,
    customers,
    activeViewId,
    setActiveViewId,
    filteredLeads,
    addLead,
    updateLead,
    addTask,
    toggleTask,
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
