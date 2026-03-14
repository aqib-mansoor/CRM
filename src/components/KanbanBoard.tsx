import React from 'react';
import { Lead, LeadStatus } from '../types';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { MoreVertical, DollarSign, Calendar } from 'lucide-react';
import { format } from 'date-fns';

interface KanbanBoardProps {
  leads: Lead[];
  onLeadClick: (id: string) => void;
  onStatusChange: (id: string, status: LeadStatus) => void;
}

const STAGES: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Closed Won'];

export function KanbanBoard({ leads, onLeadClick, onStatusChange }: KanbanBoardProps) {
  return (
    <div className="flex h-full overflow-x-auto p-6 gap-6 bg-bg/50">
      {STAGES.map(stage => {
        const stageLeads = leads.filter(l => l.status === stage);
        const totalValue = stageLeads.reduce((sum, l) => sum + l.value, 0);

        return (
          <div key={stage} className="flex-shrink-0 w-80 flex flex-col">
            <div className="mb-4 flex items-center justify-between px-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-ink/50">{stage}</h3>
                <p className="text-[10px] font-mono opacity-30 mt-0.5">
                  {stageLeads.length} {stageLeads.length === 1 ? 'LEAD' : 'LEADS'} • ${totalValue.toLocaleString()}
                </p>
              </div>
              <MoreVertical size={14} className="opacity-20" />
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 min-h-[200px] pb-10">
              <AnimatePresence mode="popLayout">
                {stageLeads.map(lead => (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    key={lead.id}
                    onClick={() => onLeadClick(lead.id)}
                    className="group bg-bg border border-line p-4 cursor-pointer hover:shadow-[8px_8px_0px_0px_rgba(20,20,20,0.05)] transition-all active:scale-[0.98]"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="text-sm font-bold leading-tight group-hover:underline">
                        {lead.firstName} {lead.lastName}
                      </h4>
                      <div className="flex items-center gap-1.5">
                        <div className="text-[10px] font-mono font-bold opacity-40">{lead.score}</div>
                        <div className={cn(
                          "w-2 h-2 rounded-full",
                          lead.score > 70 ? "bg-emerald-500" : lead.score > 40 ? "bg-amber-500" : "bg-ink/20"
                        )} />
                      </div>
                    </div>
                    
                    <p className="text-[10px] opacity-50 truncate mb-4">{lead.company || 'No Company'}</p>
                    
                    <div className="flex items-center justify-between mt-auto pt-3 border-t border-line/5">
                      <div className="flex items-center gap-1 text-[10px] font-mono font-bold">
                        <DollarSign size={10} />
                        {lead.value.toLocaleString()}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] opacity-30">
                        <Calendar size={10} />
                        {format(new Date(lead.updatedAt), 'MMM d')}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              
              {stageLeads.length === 0 && (
                <div className="h-24 border border-dashed border-line/20 flex items-center justify-center text-[10px] uppercase tracking-widest opacity-20 italic">
                  Drop Here
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
