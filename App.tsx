
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, Calendar as CalendarIcon, MapPin, Trash2, CheckCircle2, Circle, 
  Clock, AlertCircle, Wand2, ChevronRight, Archive, Layout, Edit2, 
  AlertTriangle, Users, StickyNote, BarChart3, Upload, Mail, Phone, Briefcase,
  RefreshCw, Search, ArrowUpRight, ChevronDown, XCircle, FileText, X, Filter
} from 'lucide-react';
import { GlassCard } from './components/GlassCard';
import { Modal } from './components/Modal';
import { Event, Demand, Priority, Status, EventStatus, Client, Note, AIAnalysisResult } from './types';
import { generateDemandsForEvent, analyzeProjectRisks } from './services/geminiService';

// --- UTILS ---
const generateId = () => Math.random().toString(36).substr(2, 9);

const formatDate = (dateStr: string) => {
  if (!dateStr) return 'S/ Data';
  try {
    const [year, month, day] = dateStr.split('-');
    if (!year || !month || !day) return dateStr;
    const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    return `${day} ${months[parseInt(month) - 1]}`;
  } catch (e) {
    return dateStr;
  }
};

const isOverdue = (dateStr?: string) => {
  if (!dateStr) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [year, month, day] = dateStr.split('-').map(Number);
  const due = new Date(year, month - 1, day);
  return due < today;
};

// Linkify component for Notes
const LinkifiedText: React.FC<{ text: string }> = ({ text }) => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  
  return (
    <p className="text-slate-700 font-handwriting text-base md:text-lg flex-1 whitespace-pre-wrap leading-snug font-medium opacity-90 break-words">
      {parts.map((part, i) => {
        if (part.match(urlRegex)) {
          return (
            <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline hover:text-indigo-800 transition-colors relative z-10 break-all" onClick={(e) => e.stopPropagation()}>
              {part}
            </a>
          );
        }
        return part;
      })}
    </p>
  );
};

// --- SUB-COMPONENTS ---

const DashboardView: React.FC<{ 
  events: Event[], 
  demands: Demand[], 
  aiAnalysis: AIAnalysisResult | null, 
  onRefreshAnalysis: () => void, 
  onDismissAnalysis: () => void, 
  isAnalyzing: boolean, 
  onOpenDemandModal: () => void, 
  onManageDemand: (d: Demand) => void, 
  onCompleteDemand: (id: string) => void, 
  onDeleteDemand: (id: string) => void 
}> = ({ events, demands, aiAnalysis, onRefreshAnalysis, onDismissAnalysis, isAnalyzing, onOpenDemandModal, onManageDemand, onCompleteDemand, onDeleteDemand }) => {
  
  const activeDemands = useMemo(() => {
    return demands
      .filter(d => d.status !== Status.DONE)
      .sort((a, b) => {
        const aOver = isOverdue(a.dueDate);
        const bOver = isOverdue(b.dueDate);
        if (aOver && !bOver) return -1;
        if (!aOver && bOver) return 1;
        
        const pOrder = { [Priority.HIGH]: 0, [Priority.MEDIUM]: 1, [Priority.LOW]: 2 };
        if (pOrder[a.priority] !== pOrder[b.priority]) return pOrder[a.priority] - pOrder[b.priority];

        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });
  }, [demands]);

  const getEvent = (id: string) => events.find(e => e.id === id);

  return (
    <div className="space-y-8 animate-fade-in pb-20 w-full max-w-7xl mx-auto">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row justify-between items-end gap-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-bold text-slate-800 tracking-tight mb-1">Visão Geral</h2>
          <p className="text-slate-500 font-light tracking-wide">Painel de controle operacional</p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
           <button onClick={onRefreshAnalysis} className="glass-button flex-1 md:flex-none px-4 py-3 rounded-2xl text-indigo-600 font-medium flex items-center justify-center gap-2 text-sm hover:bg-white/90 transition-all border-indigo-100 hover:shadow-lg hover:shadow-indigo-100/50">
             <Wand2 size={16} className={isAnalyzing ? "animate-spin" : ""} />
             {isAnalyzing ? 'Gerando...' : 'IA Insight'}
           </button>
           <button onClick={onOpenDemandModal} className="flex-1 md:flex-none px-6 py-3 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 font-medium shadow-xl shadow-slate-300/50 flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5">
             <Plus size={18} /> Nova Demanda
           </button>
        </div>
      </div>

      {/* AI Banner */}
      {aiAnalysis && (
        <div className="relative overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-blue-50 shadow-xl shadow-indigo-100/50 animate-slide-up">
          <button onClick={onDismissAnalysis} className="absolute top-4 right-4 p-1 rounded-full hover:bg-indigo-100 text-indigo-400 hover:text-indigo-600 transition z-20">
            <X size={16} />
          </button>
          <div className="p-6 md:p-8 relative z-10">
            <div className="flex flex-col gap-4 pr-8">
               <div className="flex items-start gap-3">
                 <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600 mt-1">
                   <Wand2 size={20} />
                 </div>
                 <h3 className="text-lg font-medium text-indigo-900 leading-relaxed">
                   {aiAnalysis.summary}
                 </h3>
               </div>
               {aiAnalysis.criticalAlerts.length > 0 && (
                 <div className="flex flex-wrap gap-3 ml-12">
                   {aiAnalysis.criticalAlerts.map((alert, i) => (
                     <span key={i} className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 text-xs font-bold flex items-center gap-2 shadow-sm">
                       <AlertTriangle size={14} /> {alert}
                     </span>
                   ))}
                 </div>
               )}
            </div>
          </div>
        </div>
      )}

      {/* Linear Demand List */}
      <div>
        <div className="flex items-center justify-between mb-4 px-2">
          <h3 className="text-lg font-bold text-slate-700 flex items-center gap-3">
            Fila de Atividades
            <span className="text-xs bg-indigo-100 text-indigo-700 px-2.5 py-0.5 rounded-full font-bold shadow-sm">{activeDemands.length}</span>
          </h3>
        </div>
        
        <div className="glass-panel rounded-[2rem] overflow-hidden border border-white/60 shadow-sm">
          {activeDemands.length > 0 ? (
            <div className="flex flex-col divide-y divide-slate-100">
              {activeDemands.map(demand => {
                const overdue = isOverdue(demand.dueDate);
                const event = getEvent(demand.eventId);
                
                return (
                  <div key={demand.id} className={`group hover-trigger relative flex items-center gap-4 p-5 transition-all duration-200 hover:bg-white/60 ${overdue ? 'bg-rose-50/40' : ''}`}>
                    
                    {/* Overdue Indicator */}
                    {overdue && <div className="absolute left-0 top-0 bottom-0 w-1 bg-rose-500"></div>}

                    {/* Complete Action */}
                    <button 
                      onClick={() => onCompleteDemand(demand.id)}
                      className="shrink-0 text-slate-300 hover:text-emerald-500 transition-colors pl-1"
                      title="Concluir"
                    >
                      <Circle size={24} strokeWidth={1.5} />
                    </button>

                    {/* Event Image Thumbnail */}
                    <div className="w-10 h-10 shrink-0 rounded-xl overflow-hidden bg-slate-100 border border-white shadow-sm flex items-center justify-center">
                      {event?.imageUrl ? (
                        <img src={event.imageUrl} alt={event.title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400">{event?.title ? event.title.substring(0,2).toUpperCase() : 'EV'}</span>
                      )}
                    </div>

                    {/* Main Content */}
                    <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center gap-1 md:gap-6">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 mb-0.5">
                          <h4 className={`font-bold text-sm truncate ${overdue ? 'text-rose-700' : 'text-slate-800'}`}>
                            {demand.title}
                          </h4>
                          {demand.priority === Priority.HIGH && (
                             <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-600 text-[10px] font-bold uppercase tracking-wide">Urgente</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          {demand.description || <span className="opacity-40 italic">Sem descrição</span>}
                        </p>
                      </div>

                      {/* Meta Info */}
                      <div className="flex items-center gap-4 md:justify-end shrink-0 mt-1 md:mt-0">
                        <div className="flex flex-col md:items-end">
                          <span className="text-[10px] text-slate-600 px-2 py-1 rounded-lg bg-white/60 border border-slate-100 font-semibold max-w-[120px] truncate shadow-sm">
                            {event?.title || 'Geral'}
                          </span>
                        </div>
                        <div className={`text-[11px] font-semibold flex items-center gap-1.5 w-20 justify-end ${overdue ? 'text-rose-500' : 'text-slate-400'}`}>
                          {formatDate(demand.dueDate)}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 pl-4 opacity-0 hover-target transition-opacity">
                      <button 
                        onClick={() => onManageDemand(demand)}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition"
                        title="Editar"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => { if(window.confirm('Excluir esta demanda permanentemente?')) onDeleteDemand(demand.id) }}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
                        title="Excluir"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-16 flex flex-col items-center justify-center text-slate-400 bg-white/20">
              <div className="w-16 h-16 bg-white/50 rounded-full flex items-center justify-center mb-4 shadow-sm">
                 <CheckCircle2 size={32} strokeWidth={1.5} className="text-emerald-400/70" />
              </div>
              <p className="text-sm font-medium text-slate-500">Tudo limpo por aqui.</p>
              <button onClick={onOpenDemandModal} className="mt-4 text-indigo-500 text-xs font-bold hover:underline">Criar primeira demanda</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const EventsView: React.FC<{ 
  events: Event[], 
  onOpenEventModal: () => void, 
  onEditEvent: (e: Event) => void, 
  onCompleteEvent: (id: string) => void, 
  onDeleteEvent: (id: string) => void 
}> = ({ events, onOpenEventModal, onEditEvent, onCompleteEvent, onDeleteEvent }) => {
  
  const activeEvents = useMemo(() => {
    return events
      .filter(e => e.status === 'ACTIVE' || e.status === 'PROSPECT')
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [events]);

  return (
    <div className="space-y-8 animate-fade-in pb-20 w-full max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-3xl font-bold text-slate-800">Eventos</h2>
        <button onClick={onOpenEventModal} className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-900 text-white hover:bg-slate-800 transition font-medium shadow-xl shadow-slate-300/50 transform hover:-translate-y-0.5">
          <Plus size={18} /> Novo Evento
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-6">
        {activeEvents.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-20 bg-white/30 rounded-[2rem] border border-dashed border-slate-300">
             <Layout size={40} className="text-slate-300 mb-3" strokeWidth={1}/>
             <p className="text-slate-500 font-medium">Nenhum evento ativo.</p>
          </div>
        )}

        {activeEvents.map(event => (
          <div key={event.id} className="group glass-panel rounded-[2rem] overflow-hidden border border-white hover:border-indigo-200 transition-all duration-300 hover:shadow-2xl hover:shadow-indigo-100/50 flex flex-col h-72 bg-white/40 relative cursor-default">
            <div className="relative h-36 bg-slate-100 overflow-hidden shrink-0">
               {event.imageUrl ? (
                  <img src={event.imageUrl} title={event.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
               ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 to-blue-100" />
               )}
               
               {/* Status Badge */}
               <div className="absolute top-3 left-3 z-10">
                 {event.status === 'PROSPECT' ? (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-100/90 text-amber-700 text-[10px] font-bold uppercase tracking-wider shadow-sm backdrop-blur-md">Prospect</span>
                 ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100/90 text-emerald-700 text-[10px] font-bold uppercase tracking-wider shadow-sm backdrop-blur-md">Ativo</span>
                 )}
               </div>

               {/* Actions Overlay - Functional Buttons */}
               <div className="absolute top-3 right-3 flex gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200 z-20 pointer-events-auto">
                  <button 
                    onClick={(e) => { e.stopPropagation(); onEditEvent(event); }} 
                    className="p-2 bg-white/90 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 backdrop-blur rounded-xl transition shadow-sm cursor-pointer"
                    title="Editar"
                  >
                    <Edit2 size={14}/>
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); onCompleteEvent(event.id); }} 
                    className="p-2 bg-white/90 hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 backdrop-blur rounded-xl transition shadow-sm cursor-pointer"
                    title="Finalizar e Arquivar"
                  >
                    <CheckCircle2 size={14}/>
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); onDeleteEvent(event.id); }} 
                    className="p-2 bg-white/90 hover:bg-rose-50 text-slate-600 hover:text-rose-600 backdrop-blur rounded-xl transition shadow-sm cursor-pointer" 
                    title="Excluir"
                  >
                    <Trash2 size={14}/>
                  </button>
               </div>
            </div>
            
            <div className="p-5 flex flex-col flex-1 justify-between relative">
              <div className="absolute -top-6 right-4 w-10 h-10 bg-white rounded-full shadow-md flex items-center justify-center text-slate-400 text-xs font-bold border border-slate-50 z-10">
                 <div className="flex flex-col items-center leading-none">
                    <span className="text-[9px] uppercase">{formatDate(event.date).split(' ')[1]}</span>
                    <span className="text-sm text-indigo-600">{formatDate(event.date).split(' ')[0]}</span>
                 </div>
              </div>
              <div className="mt-2">
                <h3 className="text-lg font-bold text-slate-800 leading-tight mb-1 truncate" title={event.title}>{event.title}</h3>
                <p className="text-xs text-slate-500 truncate max-w-[140px] flex items-center gap-1"><MapPin size={10} className="text-indigo-400"/> {event.location || 'Local não definido'}</p>
              </div>
              <div className="flex items-end justify-end">
                 <div className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center shadow-sm group-hover:bg-indigo-50 group-hover:border-indigo-100 transition-colors text-slate-300 group-hover:text-indigo-500">
                    <ChevronRight size={16} />
                 </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ArchiveView: React.FC<{ 
  events: Event[], 
  demands: Demand[], 
  onRestoreEvent: (id: string) => void, 
  onRestoreDemand: (id: string) => void, 
  onDeleteEvent: (id: string) => void 
}> = ({ events, demands, onRestoreEvent, onRestoreDemand, onDeleteEvent }) => {
  const completedEvents = events.filter(e => e.status === 'COMPLETED');
  const completedDemands = demands.filter(d => d.status === Status.DONE);
  const getEventName = (id: string) => events.find(e => e.id === id)?.title || 'Evento';

  return (
    <div className="space-y-10 animate-fade-in pb-20 w-full max-w-7xl mx-auto">
      <h2 className="text-3xl font-bold text-slate-800">Arquivados</h2>

      {/* Completed Events Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-500 border-b border-slate-200 pb-2 flex items-center gap-2"><Archive size={18}/> Eventos Finalizados</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {completedEvents.length === 0 && <p className="text-slate-400 text-sm italic col-span-full py-8 text-center border border-dashed border-slate-200 rounded-xl">Nenhum evento arquivado.</p>}
          {completedEvents.map(event => (
            <GlassCard key={event.id} className="opacity-70 hover:opacity-100 hover:bg-white transition-all border-slate-100 p-5 group relative overflow-hidden">
              <div className="flex justify-between items-start mb-3 relative z-10">
                <h4 className="font-bold text-slate-700 text-sm truncate max-w-[70%]">{event.title}</h4>
                <button onClick={(e) => { e.stopPropagation(); onDeleteEvent(event.id); }} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"><Trash2 size={14}/></button>
              </div>
              <p className="text-xs text-slate-400 mb-4 flex items-center gap-1"><CalendarIcon size={10}/> {formatDate(event.date)}</p>
              <button onClick={(e) => { e.stopPropagation(); onRestoreEvent(event.id); }} className="w-full py-2 rounded-xl bg-slate-50 hover:bg-indigo-50 text-xs text-slate-500 hover:text-indigo-600 transition flex items-center justify-center gap-2 font-semibold relative z-10 cursor-pointer">
                <RefreshCw size={12}/> Reabrir
              </button>
              <div className="absolute top-0 right-0 p-2 opacity-5 pointer-events-none">
                  <CheckCircle2 size={60} />
              </div>
            </GlassCard>
          ))}
        </div>
      </div>

      {/* Completed Demands Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-500 border-b border-slate-200 pb-2 flex items-center gap-2"><CheckCircle2 size={18}/> Histórico de Demandas</h3>
        <div className="glass-panel rounded-3xl overflow-hidden border border-white">
          {completedDemands.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">Histórico vazio.</div>
          ) : (
            <div className="max-h-[500px] overflow-y-auto custom-scrollbar">
              {completedDemands.map(demand => (
                 <div key={demand.id} className="flex items-center justify-between p-4 border-b border-slate-100 hover:bg-white/50 transition">
                    <div className="flex-1">
                      <p className="text-slate-400 text-sm line-through decoration-slate-300 font-medium">{demand.title}</p>
                      <div className="flex gap-2 mt-1">
                        <span className="text-[10px] text-slate-500 bg-white/50 px-2 rounded-md border border-slate-100 font-semibold">{getEventName(demand.eventId)}</span>
                      </div>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); onRestoreDemand(demand.id); }} className="text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition p-2 rounded-xl shadow-sm cursor-pointer" title="Restaurar">
                      <RefreshCw size={16} />
                    </button>
                 </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const CRMView: React.FC<{ clients: Client[], onAdd: () => void, onEdit: (c: Client) => void, onDelete: (id: string) => void }> = ({ clients, onAdd, onEdit, onDelete }) => {
  const sortedClients = useMemo(() => {
    return [...clients].sort((a, b) => a.name.localeCompare(b.name));
  }, [clients]);

  return (
    <div className="space-y-6 animate-fade-in pb-20 w-full max-w-7xl mx-auto">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-bold text-slate-800">CRM</h2>
        <button onClick={onAdd} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-lg shadow-indigo-200 transform hover:-translate-y-0.5">
          <Plus size={18} /> Novo Contato
        </button>
      </div>
      
      <div className="glass-panel rounded-[2rem] overflow-hidden border border-white/60">
         {clients.length === 0 ? (
           <div className="p-16 text-center flex flex-col items-center justify-center bg-white/20">
             <Users size={48} className="text-indigo-200 mb-4" strokeWidth={1} />
             <p className="text-slate-500 font-medium">Nenhum contato cadastrado.</p>
             <button onClick={onAdd} className="text-indigo-500 text-sm font-bold mt-2 hover:underline">Adicionar contato</button>
           </div>
         ) : (
           <div className="flex flex-col divide-y divide-slate-100">
             {sortedClients.map(client => (
               <div 
                 key={client.id} 
                 onClick={() => onEdit(client)} 
                 className="group flex flex-col md:flex-row md:items-center gap-4 p-6 hover:bg-white/60 transition-all cursor-pointer"
               >
                 {/* Avatar & Name */}
                 <div className="flex items-center gap-4 w-full md:w-1/3 shrink-0">
                   <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-100 to-white flex items-center justify-center text-indigo-600 font-bold text-xl shadow-sm border border-white">
                     {client.name.charAt(0).toUpperCase()}
                   </div>
                   <div className="min-w-0">
                     <h3 className="text-base font-bold text-slate-800 truncate">{client.name}</h3>
                     <p className="text-xs text-slate-500 truncate font-medium">{client.company || 'Empresa não informada'}</p>
                   </div>
                 </div>

                 {/* Role & Status */}
                 <div className="w-full md:w-1/4 shrink-0 flex flex-col gap-1.5">
                    <p className="text-sm font-medium text-slate-600 truncate flex items-center gap-1.5">
                       <Briefcase size={14} className="text-indigo-300"/> {client.role || 'Cargo não informado'}
                    </p>
                    <div className="flex">
                       <span className={`text-[10px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-md border w-fit ${client.status === 'Active' ? 'border-emerald-200 text-emerald-700 bg-emerald-50' : client.status === 'Inactive' ? 'border-rose-200 text-rose-600 bg-rose-50' : 'border-amber-200 text-amber-700 bg-amber-50'}`}>
                         {client.status === 'Potential' ? 'Potencial' : client.status === 'Active' ? 'Ativo' : 'Inativo'}
                       </span>
                    </div>
                 </div>

                 {/* Contact Info */}
                 <div className="w-full md:w-1/4 shrink-0 flex flex-col gap-1.5 text-xs text-slate-500">
                   <p className="flex items-center gap-2 truncate font-medium"><Mail size={14} className="text-indigo-300"/> {client.email || '-'}</p>
                   <p className="flex items-center gap-2 truncate font-medium"><Phone size={14} className="text-indigo-300"/> {client.phone || '-'}</p>
                 </div>

                 {/* Actions */}
                 <div className="flex-1 flex items-center justify-end gap-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={(e) => { e.stopPropagation(); onEdit(client); }} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition" title="Editar">
                       <Edit2 size={18}/>
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); onDelete(client.id); }} className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition" title="Excluir">
                       <Trash2 size={18}/>
                    </button>
                 </div>
               </div>
             ))}
           </div>
         )}
      </div>
    </div>
  );
};

const CalendarView: React.FC<{ demands: Demand[] }> = ({ demands }) => {
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [selectedDay, setSelectedDay] = useState<number | null>(today.getDate());

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

  const getDemandsForDay = (day: number) => {
    return demands.filter(d => {
      if (!d.dueDate) return false;
      const dueStr = d.dueDate; 
      const currentStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return dueStr === currentStr;
    });
  };

  return (
    <div className="flex flex-col xl:flex-row gap-6 animate-fade-in w-full min-h-full pb-20 max-w-7xl mx-auto">
      <div className="flex-1 flex flex-col">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-3xl font-bold text-slate-800">Calendário</h2>
          <div className="flex items-center gap-2 bg-white/60 rounded-xl p-1 border border-white shadow-sm backdrop-blur-md">
            <button onClick={() => setCurrentMonth(p => p === 0 ? 11 : p - 1)} className="p-2 hover:bg-white rounded-lg text-slate-600 transition"><ChevronRight className="rotate-180" size={18}/></button>
            <span className="text-slate-700 font-bold w-36 text-center text-sm uppercase tracking-wide">{monthNames[currentMonth]} {currentYear}</span>
            <button onClick={() => setCurrentMonth(p => p === 11 ? 0 : p + 1)} className="p-2 hover:bg-white rounded-lg text-slate-600 transition"><ChevronRight size={18}/></button>
          </div>
        </div>
        
        <div className="glass-panel rounded-[2rem] p-6 border-white flex flex-col min-h-[500px] shadow-md">
          <div className="grid grid-cols-7 mb-4 text-indigo-400 text-xs font-bold text-center uppercase tracking-widest">
            <div>Dom</div><div>Seg</div><div>Ter</div><div>Qua</div><div>Qui</div><div>Sex</div><div>Sab</div>
          </div>
          <div className="grid grid-cols-7 auto-rows-fr gap-2 flex-1">
            {Array.from({ length: firstDayOfMonth }).map((_, i) => <div key={`empty-${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayDemands = getDemandsForDay(day);
              const isToday = day === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear();
              const isSelected = selectedDay === day;

              return (
                <div 
                  key={day} 
                  onClick={() => setSelectedDay(day)}
                  className={`
                    rounded-2xl p-1.5 md:p-2 border transition-all cursor-pointer relative flex flex-col items-center justify-start group min-h-[70px] md:min-h-[90px]
                    ${isSelected ? 'border-indigo-300 bg-indigo-50 shadow-inner' : 'border-transparent bg-white/40 hover:bg-white/80 hover:shadow-sm'}
                    ${isToday ? 'text-indigo-600' : 'text-slate-600'}
                  `}
                >
                  <span className={`text-sm font-bold ${isToday ? 'bg-indigo-100 px-2 rounded-full' : ''}`}>{day}</span>
                  <div className="flex gap-1 mt-2 justify-center w-full flex-wrap content-start">
                      {dayDemands.slice(0, 5).map((d, idx) => (
                        <div key={idx} className={`w-1.5 h-1.5 rounded-full ${d.priority === Priority.HIGH ? 'bg-rose-500' : d.priority === Priority.MEDIUM ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                      ))}
                      {dayDemands.length > 5 && <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="w-full xl:w-96 glass-panel rounded-[2rem] p-6 flex flex-col h-auto xl:h-auto border-white bg-white/60 shadow-lg">
        <h3 className="text-lg font-bold text-slate-700 mb-4 border-b border-slate-200 pb-4 flex items-center gap-2">
          <Clock size={18} className="text-indigo-400" />
          {selectedDay ? `${selectedDay} de ${monthNames[currentMonth]}` : 'Detalhes'}
        </h3>
        <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 max-h-[400px] xl:max-h-none pr-1">
          {selectedDay ? (
            getDemandsForDay(selectedDay).length > 0 ? (
              getDemandsForDay(selectedDay).map(d => (
                <div key={d.id} className={`p-4 rounded-2xl border transition hover:scale-[1.02] ${d.status === Status.DONE ? 'bg-slate-50 border-slate-100 opacity-60' : 'bg-white border-white shadow-sm'}`}>
                  <p className="text-slate-800 font-bold text-sm truncate leading-tight">{d.title}</p>
                  <div className="flex items-center justify-between mt-2">
                     <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider ${d.priority === Priority.HIGH ? 'bg-rose-100 text-rose-600' : d.priority === Priority.MEDIUM ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>{d.priority}</span>
                     <span className="text-[10px] text-slate-400 font-medium">{d.status}</span>
                  </div>
                </div>
              ))
            ) : <div className="flex flex-col items-center justify-center h-40 text-slate-400 text-sm italic">
                  <CalendarIcon size={32} className="mb-2 opacity-20"/>
                  Dia livre.
                </div>
          ) : (
            <p className="text-slate-400 text-sm text-center mt-10">Selecione um dia.</p>
          )}
        </div>
      </div>
    </div>
  );
};

const NotesView: React.FC<{ notes: Note[], onAdd: () => void, onEdit: (n: Note) => void, onDelete: (id: string) => void }> = ({ notes, onAdd, onEdit, onDelete }) => {
  const sortedNotes = useMemo(() => [...notes].sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [notes]);

  return (
    <div className="space-y-6 animate-fade-in pb-20 w-full max-w-7xl mx-auto">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-bold text-slate-800">Anotações</h2>
        <button onClick={onAdd} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-900 font-bold transition shadow-lg shadow-amber-100 transform hover:-translate-y-0.5">
          <Plus size={18} /> Nova Nota
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        {sortedNotes.map((note, index) => (
          <div 
            key={note.id} 
            onClick={() => onEdit(note)}
            className={`p-6 shadow-lg relative group cursor-pointer hover:-translate-y-1 transition-transform duration-300 min-h-[240px] flex flex-col ${note.color} rounded-sm`}
            style={{ 
              clipPath: 'polygon(0% 0%, 100% 0%, 100% 85%, 85% 100%, 0% 100%)',
              transform: `rotate(${index % 2 === 0 ? '1deg' : '-1deg'})` 
            }} 
          >
            <LinkifiedText text={note.content} />
            <div className="flex justify-between items-end mt-4 border-t border-black/5 pt-2 relative z-10">
              <span className="text-[10px] text-black/40 font-mono font-bold">{formatDate(note.createdAt.split('T')[0])}</span>
              <button onClick={(e) => { e.stopPropagation(); onDelete(note.id); }} className="text-black/20 hover:text-rose-600 transition p-1 rounded-full hover:bg-black/5">
                <Trash2 size={16} />
              </button>
            </div>
            <div className="absolute bottom-0 right-0 w-10 h-10 bg-black/5" style={{ clipPath: 'polygon(0 0, 0 100%, 100% 0)' }}></div>
          </div>
        ))}
        {sortedNotes.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-20 opacity-40">
             <StickyNote size={48} className="mb-2"/>
             <p>Nenhuma anotação.</p>
          </div>
        )}
      </div>
    </div>
  );
};

// --- MAIN APP ---

const App: React.FC = () => {
  const [view, setView] = useState<'dashboard' | 'events' | 'crm' | 'calendar' | 'notes' | 'archive'>('dashboard');
  const [events, setEvents] = useState<Event[]>([]);
  const [demands, setDemands] = useState<Demand[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysisResult | null>(null);
  
  // Modals
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [eventForm, setEventForm] = useState<Partial<Event>>({});
  
  const [isDemandModalOpen, setIsDemandModalOpen] = useState(false);
  const [demandForm, setDemandForm] = useState<Partial<Demand>>({ priority: Priority.MEDIUM, status: Status.PENDING });

  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientForm, setClientForm] = useState<Partial<Client>>({ status: 'Potential' });

  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [noteForm, setNoteForm] = useState<string>('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // --- INIT & SYNC ---
  useEffect(() => {
    const loadData = () => {
      try {
        const e = localStorage.getItem('events');
        const d = localStorage.getItem('demands');
        const c = localStorage.getItem('clients');
        const n = localStorage.getItem('notes');
        const a = localStorage.getItem('aiAnalysis');
        
        if (e) setEvents(JSON.parse(e));
        if (d) setDemands(JSON.parse(d));
        if (c) setClients(JSON.parse(c));
        if (n) setNotes(JSON.parse(n));
        if (a) setAiAnalysis(JSON.parse(a));
      } catch(err) {
        console.error("Failed to load data", err);
      }
    };

    loadData();
    window.addEventListener('storage', loadData);
    return () => window.removeEventListener('storage', loadData);
  }, []);

  const persist = (key: string, data: any) => localStorage.setItem(key, JSON.stringify(data));
  useEffect(() => persist('events', events), [events]);
  useEffect(() => persist('demands', demands), [demands]);
  useEffect(() => persist('clients', clients), [clients]);
  useEffect(() => persist('notes', notes), [notes]);
  useEffect(() => persist('aiAnalysis', aiAnalysis), [aiAnalysis]);

  // --- LOGIC ---

  const handleRefreshAnalysis = async () => {
    setIsAnalyzing(true);
    const result = await analyzeProjectRisks(events, demands);
    setAiAnalysis(result);
    setIsAnalyzing(false);
  };

  const handleDismissAnalysis = () => {
    setAiAnalysis(null);
  };

  const handleSaveEvent = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!eventForm.title || !eventForm.date) {
      alert("Por favor, preencha o título e a data do evento.");
      return;
    }

    if (eventForm.id) {
      setEvents(prev => prev.map(e => e.id === eventForm.id ? { ...e, ...eventForm } as Event : e));
    } else {
      const newEvent: Event = {
        id: generateId(),
        title: eventForm.title,
        date: eventForm.date,
        location: eventForm.location || '',
        description: eventForm.description || '',
        status: eventForm.status || 'ACTIVE', 
        imageUrl: eventForm.imageUrl
      };
      setEvents(prev => [...prev, newEvent]);
    }
    setIsEventModalOpen(false);
    setEventForm({});
  };

  const handleCompleteEvent = (id: string) => {
    if (window.confirm("Deseja finalizar este evento? Ele será movido para os Arquivados.")) {
      setEvents(prev => prev.map(e => e.id === id ? { ...e, status: 'COMPLETED' } : e));
    }
  };

  const handleRestoreEvent = (id: string) => {
    setEvents(prev => prev.map(e => e.id === id ? { ...e, status: 'ACTIVE' } : e));
  };

  const handleDeleteEvent = (id: string) => {
    if (window.confirm("Tem certeza que deseja excluir este evento permanentemente? Todas as demandas associadas também serão excluídas.")) {
      setEvents(prev => prev.filter(e => e.id !== id));
      setDemands(prev => prev.filter(d => d.eventId !== id));
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if(file.size > 5000000) { // 5MB limit
        alert("A imagem é muito grande. Máximo 5MB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
          if (typeof reader.result === 'string') {
              setEventForm(prev => ({ ...prev, imageUrl: reader.result as string }));
          }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveDemand = () => {
    // Smart Auto-select event if only one exists and none selected
    let targetEventId = demandForm.eventId;
    if (!targetEventId) {
      if (events.length > 0) {
         if(events.length === 1) {
            targetEventId = events[0].id;
         } else {
           alert("Selecione um evento para esta demanda.");
           return;
         }
      } else {
        alert("Crie um evento antes de adicionar demandas.");
        return;
      }
    }

    if (demandForm.id) {
      setDemands(prev => prev.map(d => d.id === demandForm.id ? { ...d, ...demandForm, eventId: targetEventId! } as Demand : d));
    } else {
      const newDemand: Demand = {
        id: generateId(),
        eventId: targetEventId!,
        title: demandForm.title!,
        description: demandForm.description || '',
        priority: demandForm.priority || Priority.MEDIUM,
        status: demandForm.status || Status.PENDING,
        dueDate: demandForm.dueDate
      };
      setDemands(prev => [...prev, newDemand]);
    }
    setIsDemandModalOpen(false);
    setDemandForm({ priority: Priority.MEDIUM, status: Status.PENDING });
  };

  const handleSaveClient = () => {
    if(!clientForm.name) {
      alert("Nome é obrigatório.");
      return;
    }
    if (clientForm.id) {
      setClients(prev => prev.map(c => c.id === clientForm.id ? { ...c, ...clientForm } as Client : c));
    } else {
      const newClient: Client = {
        id: generateId(),
        name: clientForm.name,
        company: clientForm.company || '',
        role: clientForm.role || '',
        email: clientForm.email || '',
        phone: clientForm.phone || '',
        status: clientForm.status as any || 'Potential',
        notes: clientForm.notes || ''
      };
      setClients(prev => [...prev, newClient]);
    }
    setIsClientModalOpen(false);
    setClientForm({ status: 'Potential' });
  };

  const handleSaveNote = () => {
    if(!noteForm.trim()) return;
    if (editingNoteId) {
      setNotes(prev => prev.map(n => n.id === editingNoteId ? { ...n, content: noteForm } : n));
    } else {
      const colors = ['bg-yellow-200', 'bg-blue-200', 'bg-green-200', 'bg-pink-200', 'bg-purple-200'];
      const newNote: Note = {
        id: generateId(),
        content: noteForm,
        createdAt: new Date().toISOString(),
        color: colors[Math.floor(Math.random() * colors.length)]
      };
      setNotes(prev => [newNote, ...prev]);
    }
    setIsNoteModalOpen(false);
    setNoteForm('');
    setEditingNoteId(null);
  };

  const openNoteEdit = (note: Note) => {
    setEditingNoteId(note.id);
    setNoteForm(note.content);
    setIsNoteModalOpen(true);
  };

  // Filter dropdown options
  const activeEventOptions = events.filter(e => e.status === 'ACTIVE' || e.status === 'PROSPECT');

  return (
    <div className="min-h-screen flex bg-transparent font-sans selection:bg-indigo-100 selection:text-indigo-800">
      
      {/* SIDEBAR */}
      <aside className="w-20 lg:w-72 flex-shrink-0 border-r border-white/60 bg-white/30 glass-sidebar flex flex-col justify-between z-30 transition-all duration-300 sticky top-0 h-screen">
        <div>
          <div className="h-24 flex items-center justify-center lg:justify-start lg:px-8 border-b border-white/40">
            <div className="w-11 h-11 bg-gradient-to-tr from-indigo-600 to-blue-500 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200 shrink-0 text-white transform transition hover:scale-105">
              <Layout size={22} strokeWidth={2.5} />
            </div>
            <div className="hidden lg:block ml-4">
              <h1 className="font-bold text-lg tracking-tight text-slate-800">
                Lon Demandas
              </h1>
              <div className="flex items-center gap-1.5">
                 <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                 <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Pro v3.2</p>
              </div>
            </div>
          </div>

          <nav className="p-4 space-y-2">
            {[
              { id: 'dashboard', label: 'Visão Geral', icon: BarChart3 },
              { id: 'events', label: 'Eventos', icon: Layout },
              { id: 'calendar', label: 'Calendário', icon: CalendarIcon },
              { id: 'crm', label: 'CRM', icon: Users },
              { id: 'notes', label: 'Anotações', icon: StickyNote },
              { id: 'archive', label: 'Arquivados', icon: Archive },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setView(item.id as any)}
                className={`w-full flex items-center justify-center lg:justify-start lg:px-5 py-3.5 rounded-2xl transition-all duration-200 group relative border ${view === item.id ? 'bg-white shadow-md shadow-slate-100 border-white text-indigo-600 scale-[1.02]' : 'border-transparent text-slate-500 hover:bg-white/40 hover:text-indigo-500'}`}
              >
                <item.icon size={20} className={`transition-transform duration-200 ${view === item.id ? 'text-indigo-600' : 'group-hover:scale-110'}`} strokeWidth={view === item.id ? 2.5 : 2} />
                <span className={`hidden lg:block ml-3 font-semibold text-sm ${view === item.id ? 'text-slate-800' : ''}`}>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>
        
        <div className="p-6 hidden lg:block">
          <div className="p-5 rounded-3xl bg-gradient-to-br from-white to-indigo-50 border border-white shadow-sm">
             <div className="flex items-center gap-3">
               <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                 <Briefcase size={14} strokeWidth={2.5}/>
               </div>
               <div>
                 <p className="text-xs font-bold text-slate-700">Status Online</p>
                 <p className="text-[10px] text-slate-400 font-medium">Dados Sincronizados</p>
               </div>
             </div>
          </div>
        </div>
      </aside>

      {/* CONTENT WRAPPER */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        
        {/* Top Navbar */}
        <div className="h-20 flex items-center px-8 justify-between bg-white/10 backdrop-blur-sm z-20 sticky top-0">
          <div className="text-slate-400 text-xs flex items-center gap-2 font-semibold tracking-wide">
            <span className="uppercase">Lon Demandas</span>
            <ChevronRight size={10} className="opacity-40" />
            <span className="capitalize text-slate-600 bg-white/40 px-2 py-1 rounded-md">{view === 'dashboard' ? 'Visão Geral' : view === 'crm' ? 'CRM' : view}</span>
          </div>
          <div className="flex items-center gap-5">
            <button className="p-2 text-slate-400 hover:text-indigo-600 transition bg-white/40 hover:bg-white rounded-full shadow-sm border border-white/50">
                <Search size={18}/>
            </button>
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 to-blue-500 border-2 border-white shadow-lg shadow-indigo-100 flex items-center justify-center text-xs font-bold text-white cursor-pointer transform hover:scale-105 transition">
              AD
            </div>
          </div>
        </div>

        {/* Fluid layout */}
        <main className="flex-1 overflow-y-auto custom-scrollbar p-6 md:p-10 w-full">
          
          {view === 'dashboard' && (
            <DashboardView 
              events={events} 
              demands={demands} 
              aiAnalysis={aiAnalysis} 
              onRefreshAnalysis={handleRefreshAnalysis}
              onDismissAnalysis={handleDismissAnalysis}
              isAnalyzing={isAnalyzing}
              onOpenDemandModal={() => { setDemandForm({ priority: Priority.MEDIUM, status: Status.PENDING }); setIsDemandModalOpen(true); }}
              onManageDemand={(d) => { setDemandForm(d); setIsDemandModalOpen(true); }}
              onCompleteDemand={(id) => setDemands(p => p.map(d => d.id === id ? { ...d, status: Status.DONE } : d))}
              onDeleteDemand={(id) => setDemands(p => p.filter(d => d.id !== id))}
            />
          )}

          {view === 'events' && (
            <EventsView 
              events={events}
              onOpenEventModal={() => { setEventForm({status: 'ACTIVE'}); setIsEventModalOpen(true); }}
              onEditEvent={(e) => { setEventForm(e); setIsEventModalOpen(true); }}
              onCompleteEvent={handleCompleteEvent}
              onDeleteEvent={handleDeleteEvent}
            />
          )}

          {view === 'archive' && (
            <ArchiveView 
              events={events} 
              demands={demands} 
              onRestoreEvent={handleRestoreEvent}
              onRestoreDemand={(id) => setDemands(p => p.map(d => d.id === id ? { ...d, status: Status.PENDING } : d))}
              onDeleteEvent={handleDeleteEvent}
            />
          )}

          {view === 'crm' && <CRMView clients={clients} onAdd={() => { setClientForm({ status: 'Potential' }); setIsClientModalOpen(true); }} onEdit={(c) => { setClientForm(c); setIsClientModalOpen(true); }} onDelete={(id) => setClients(p => p.filter(c => c.id !== id))} />}
          {view === 'calendar' && <CalendarView demands={demands} />}
          {view === 'notes' && <NotesView notes={notes} onAdd={() => { setNoteForm(''); setEditingNoteId(null); setIsNoteModalOpen(true); }} onEdit={openNoteEdit} onDelete={(id) => setNotes(p => p.filter(n => n.id !== id))} />}
        </main>
      </div>

      {/* --- MODALS --- */}
      
      <Modal isOpen={isEventModalOpen} onClose={() => setIsEventModalOpen(false)} title={eventForm.id ? "Editar Evento" : "Novo Evento"}>
         <form onSubmit={handleSaveEvent} className="space-y-6">
           <div className="flex flex-col items-center justify-center">
             <label className="w-full h-40 border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 hover:border-indigo-300 transition overflow-hidden relative group bg-slate-50/30">
               {eventForm.imageUrl ? (
                 <>
                   <img src={eventForm.imageUrl} className="w-full h-full object-cover absolute inset-0 opacity-90 group-hover:opacity-70 transition duration-500" />
                   <div className="z-10 bg-white/90 px-4 py-2 rounded-full text-xs font-bold text-slate-700 shadow-lg backdrop-blur-md transform scale-90 group-hover:scale-100 transition">Alterar Capa</div>
                 </>
               ) : (
                 <div className="text-center text-slate-400">
                   <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-2 text-indigo-300 group-hover:scale-110 transition">
                      <Upload size={20} strokeWidth={2.5} />
                   </div>
                   <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Carregar Imagem</span>
                 </div>
               )}
               <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
             </label>
           </div>
           <div className="space-y-4">
             <input type="text" placeholder="Título do Evento *" value={eventForm.title || ''} onChange={e => setEventForm({...eventForm, title: e.target.value})} className="w-full px-5 py-4 rounded-2xl glass-input placeholder-slate-400 font-bold text-lg" autoFocus required />
             
             <div className="grid grid-cols-2 gap-4">
                <div className="relative">
                  <select value={eventForm.status || 'ACTIVE'} onChange={e => setEventForm({...eventForm, status: e.target.value as EventStatus})} className="w-full glass-input px-5 py-4 rounded-2xl appearance-none bg-white text-slate-700 font-medium">
                    <option value="ACTIVE">Ativo</option>
                    <option value="PROSPECT">Prospectar</option>
                    <option value="COMPLETED">Finalizado</option>
                  </select>
                  <ChevronDown size={16} className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"/>
                </div>
                <input type="date" value={eventForm.date || ''} onChange={e => setEventForm({...eventForm, date: e.target.value})} className="glass-input px-5 py-4 rounded-2xl text-slate-700 font-medium" required />
             </div>

             <div className="relative">
               <input type="text" placeholder="Localização" value={eventForm.location || ''} onChange={e => setEventForm({...eventForm, location: e.target.value})} className="w-full glass-input px-5 py-4 rounded-2xl placeholder-slate-400 pl-12" />
               <MapPin size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
             </div>
             
             <textarea placeholder="Descrição detalhada do evento..." value={eventForm.description || ''} onChange={e => setEventForm({...eventForm, description: e.target.value})} className="glass-input px-5 py-4 rounded-2xl h-32 w-full resize-none placeholder-slate-400" />
           </div>
           <button type="submit" className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-bold transition shadow-xl shadow-slate-300 transform hover:-translate-y-0.5">Salvar Evento</button>
         </form>
      </Modal>

      <Modal isOpen={isDemandModalOpen} onClose={() => setIsDemandModalOpen(false)} title="Gerenciar Demanda">
        <div className="space-y-6">
           <div className="space-y-4">
             <div className="relative">
               <select 
                  value={demandForm.eventId || ''} 
                  onChange={e => setDemandForm({...demandForm, eventId: e.target.value})} 
                  className="w-full glass-input px-5 py-4 rounded-2xl appearance-none text-slate-700 bg-white font-bold"
               >
                 <option value="" disabled className="text-slate-400 font-normal">Selecione o Evento...</option>
                 {activeEventOptions.map(e => (
                   <option key={e.id} value={e.id} className="text-slate-700 font-medium">{e.title}</option>
                 ))}
               </select>
               <ChevronDown size={16} className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"/>
             </div>
             
             <input type="text" placeholder="Título da demanda" value={demandForm.title || ''} onChange={e => setDemandForm({...demandForm, title: e.target.value})} className="w-full px-5 py-4 rounded-2xl glass-input placeholder-slate-400 font-medium text-lg" />
             
             <div className="grid grid-cols-2 gap-4">
               <div className="relative">
                  <select value={demandForm.priority} onChange={e => setDemandForm({...demandForm, priority: e.target.value as Priority})} className="w-full glass-input px-5 py-4 rounded-2xl appearance-none bg-white text-slate-700 font-medium">
                    {Object.values(Priority).map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <ChevronDown size={16} className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"/>
               </div>
               <input type="date" value={demandForm.dueDate || ''} onChange={e => setDemandForm({...demandForm, dueDate: e.target.value})} className="glass-input px-5 py-4 rounded-2xl text-slate-700 font-medium" />
             </div>
             <textarea placeholder="Detalhes operacionais..." value={demandForm.description || ''} onChange={e => setDemandForm({...demandForm, description: e.target.value})} className="glass-input px-5 py-4 rounded-2xl h-32 w-full resize-none placeholder-slate-400" />
           </div>
           <button onClick={handleSaveDemand} className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold transition shadow-xl shadow-indigo-200 transform hover:-translate-y-0.5">Salvar Demanda</button>
        </div>
      </Modal>

      <Modal isOpen={isClientModalOpen} onClose={() => setIsClientModalOpen(false)} title={clientForm.id ? "Editar Contato" : "Novo Contato"}>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
             <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-300">
                <Users size={24} />
             </div>
             <input type="text" placeholder="Nome Completo" value={clientForm.name || ''} onChange={e => setClientForm({...clientForm, name: e.target.value})} className="flex-1 px-5 py-4 rounded-2xl glass-input placeholder-slate-400 font-bold text-lg" />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <input type="text" placeholder="Empresa" value={clientForm.company || ''} onChange={e => setClientForm({...clientForm, company: e.target.value})} className="glass-input px-5 py-4 rounded-2xl placeholder-slate-400" />
            <input type="text" placeholder="Cargo" value={clientForm.role || ''} onChange={e => setClientForm({...clientForm, role: e.target.value})} className="glass-input px-5 py-4 rounded-2xl placeholder-slate-400" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <input type="email" placeholder="Email" value={clientForm.email || ''} onChange={e => setClientForm({...clientForm, email: e.target.value})} className="glass-input px-5 py-4 rounded-2xl placeholder-slate-400" />
            <input type="tel" placeholder="Telefone" value={clientForm.phone || ''} onChange={e => setClientForm({...clientForm, phone: e.target.value})} className="glass-input px-5 py-4 rounded-2xl placeholder-slate-400" />
          </div>
          <div className="relative">
             <select value={clientForm.status} onChange={e => setClientForm({...clientForm, status: e.target.value as any})} className="w-full glass-input px-5 py-4 rounded-2xl bg-white text-slate-700 font-medium appearance-none">
               <option value="Potential">Potencial</option>
               <option value="Active">Ativo</option>
               <option value="Inactive">Inativo</option>
             </select>
             <ChevronDown size={16} className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"/>
          </div>
          
          <div className="border-t border-slate-200 pt-4">
             <label className="text-xs text-slate-500 mb-2 block font-bold uppercase tracking-wider">Histórico & Observações</label>
             <textarea 
                placeholder="Anote reuniões, preferências..." 
                value={clientForm.notes || ''} 
                onChange={e => setClientForm({...clientForm, notes: e.target.value})} 
                className="glass-input px-5 py-4 rounded-2xl h-32 w-full resize-none text-sm placeholder-slate-400" 
             />
          </div>

          <button onClick={handleSaveClient} className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-bold transition shadow-xl shadow-slate-300 transform hover:-translate-y-0.5">Salvar Contato</button>
        </div>
      </Modal>

       <Modal isOpen={isNoteModalOpen} onClose={() => setIsNoteModalOpen(false)} title={editingNoteId ? "Editar Nota" : "Nova Nota"}>
        <div className="space-y-6">
          <textarea 
            placeholder="Escreva sua ideia aqui... (URLs viram links)" 
            value={noteForm} 
            onChange={e => setNoteForm(e.target.value)} 
            className="glass-input px-6 py-6 rounded-3xl h-80 w-full resize-none text-lg leading-relaxed placeholder-slate-300 border-2 border-transparent focus:border-amber-200" 
            autoFocus
          />
          <button onClick={handleSaveNote} className="w-full py-4 bg-amber-400 hover:bg-amber-300 text-amber-900 font-bold rounded-2xl transition shadow-xl shadow-amber-100 transform hover:-translate-y-0.5">
            {editingNoteId ? "Atualizar Nota" : "Colar Nota"}
          </button>
        </div>
      </Modal>

    </div>
  );
};

export default App;
