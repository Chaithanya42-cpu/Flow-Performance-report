import React, { useState } from 'react';
import { DataInput } from './components/DataInput';
import { Dashboard } from './components/Dashboard';
import { FlowTrends } from './components/FlowTrends';
import { FlowComparison } from './components/FlowComparison';
import { CampaignAnalysis } from './components/CampaignAnalysis';
import { AutomationData, CampaignData } from './types';
import { Button } from '@/components/ui/button';
import { BarChart3, ChevronLeft, LayoutDashboard, Settings2, TrendingUp, GitCompare, Megaphone } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [data, setData] = useState<AutomationData[] | null>(null);
  const [campaignData, setCampaignData] = useState<CampaignData[] | null>(null);
  const [view, setView] = useState<'input' | 'dashboard' | 'trends' | 'comparison' | 'campaigns'>('input');

  const handleDataLoaded = (newData: AutomationData[]) => {
    setData(newData);
  };

  const handleCampaignDataLoaded = (newData: CampaignData[]) => {
    setCampaignData(newData);
  };

  return (
    <div className="min-h-screen bg-bg text-text-main font-sans flex overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[300px] bg-sidebar border-right border-border flex flex-col p-8 shrink-0 hidden md:flex">
        <div className="font-serif italic text-2xl mb-12 tracking-wider text-text-main">
          FLOW TRENDS.
        </div>
        
        <div className="space-y-10">
          <div className="space-y-4">
            <span className="text-xs uppercase tracking-[0.2em] text-text-dim font-bold block">Navigation</span>
            <div className="space-y-2">
              <button 
                onClick={() => data && setView('dashboard')}
                disabled={!data}
                className={`w-full text-left px-4 py-4 rounded-lg text-lg transition-colors flex items-center gap-4 ${
                  view === 'dashboard' 
                    ? 'bg-card text-text-main border border-border' 
                    : !data 
                      ? 'text-text-dim/30 cursor-not-allowed' 
                      : 'text-text-dim hover:text-text-main'
                }`}
              >
                <LayoutDashboard className="w-8 h-8" />
                Dashboard
              </button>
              <button 
                onClick={() => data && setView('trends')}
                disabled={!data}
                className={`w-full text-left px-4 py-4 rounded-lg text-lg transition-colors flex items-center gap-4 ${
                  view === 'trends' 
                    ? 'bg-card text-text-main border border-border' 
                    : !data 
                      ? 'text-text-dim/30 cursor-not-allowed' 
                      : 'text-text-dim hover:text-text-main'
                }`}
              >
                <TrendingUp className="w-8 h-8" />
                Flow Trend
              </button>
              <button 
                onClick={() => data && setView('comparison')}
                disabled={!data}
                className={`w-full text-left px-4 py-4 rounded-lg text-lg transition-colors flex items-center gap-4 ${
                  view === 'comparison' 
                    ? 'bg-card text-text-main border border-border' 
                    : !data 
                      ? 'text-text-dim/30 cursor-not-allowed' 
                      : 'text-text-dim hover:text-text-main'
                }`}
              >
                <GitCompare className="w-8 h-8" />
                Flow Comparison
              </button>
              <button 
                onClick={() => campaignData && setView('campaigns')}
                disabled={!campaignData}
                className={`w-full text-left px-4 py-4 rounded-lg text-lg transition-colors flex items-center gap-4 ${
                  view === 'campaigns' 
                    ? 'bg-card text-text-main border border-border' 
                    : !campaignData 
                      ? 'text-text-dim/30 cursor-not-allowed' 
                      : 'text-text-dim hover:text-text-main'
                }`}
              >
                <Megaphone className="w-8 h-8" />
                Campaigns
              </button>
              <button 
                onClick={() => setView('input')}
                className={`w-full text-left px-4 py-4 rounded-lg text-lg transition-colors flex items-center gap-4 ${view === 'input' ? 'bg-card text-text-main border border-border' : 'text-text-dim hover:text-text-main'}`}
              >
                <Settings2 className="w-8 h-8" />
                Data Config
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <span className="text-xs uppercase tracking-[0.2em] text-text-dim font-bold block">Status</span>
            <div className="space-y-3">
              <div className="px-4 py-3 rounded-lg bg-card/50 border border-border/50">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-widest text-text-dim font-bold">Flows</span>
                  <div className={`w-2 h-2 rounded-full ${data ? 'bg-positive shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-text-dim/30'}`} />
                </div>
              </div>
              <div className="px-4 py-3 rounded-lg bg-card/50 border border-border/50">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-widest text-text-dim font-bold">Campaigns</span>
                  <div className={`w-2 h-2 rounded-full ${campaignData ? 'bg-positive shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-text-dim/30'}`} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-auto pt-6 border-t border-border/50">
          <div className="text-[10px] uppercase tracking-[0.3em] font-bold text-text-dim/50 flex items-center gap-2">
            <BarChart3 className="w-3 h-3" />
            v1.1.0
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b border-border px-8 flex items-center justify-between shrink-0 bg-bg/50 backdrop-blur-md z-10">
          <div className="flex flex-col">
            <h1 className="font-serif text-xl text-text-main">
              {view === 'input' ? 'Data Configuration' : view === 'dashboard' ? 'Automation Growth Analysis' : view === 'trends' ? 'Flow Performance Trends' : view === 'comparison' ? 'Flow Period Comparison' : 'Campaign Performance Analysis'}
            </h1>
            <p className="text-[10px] text-text-dim uppercase tracking-wider">
              {view === 'input' ? 'Raw Data Injection' : view === 'dashboard' ? 'Period Analysis • Aggregated Flow Performance' : view === 'trends' ? 'Individual Journey Tracking • Trend Analysis' : view === 'comparison' ? 'Period-over-Period Delta Analysis' : 'Email & SMS Campaign Channel Performance'}
            </p>
          </div>
          
          <div className="flex items-center gap-3 md:hidden">
             <Button variant="ghost" size="sm" onClick={() => setView(view === 'input' ? 'dashboard' : view === 'dashboard' ? 'trends' : view === 'trends' ? 'comparison' : view === 'comparison' ? 'campaigns' : 'input')}>
               {view === 'input' ? <LayoutDashboard className="w-4 h-4" /> : view === 'dashboard' ? <TrendingUp className="w-4 h-4" /> : view === 'trends' ? <GitCompare className="w-4 h-4" /> : view === 'comparison' ? <Megaphone className="w-4 h-4" /> : <Settings2 className="w-4 h-4" />}
             </Button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <AnimatePresence mode="wait">
            {view === 'input' ? (
              <motion.div
                key="input"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="max-w-3xl mx-auto w-full"
              >
                <DataInput 
                  onDataLoaded={handleDataLoaded} 
                  onCampaignDataLoaded={handleCampaignDataLoaded}
                  hasFlows={!!data}
                  hasCampaigns={!!campaignData}
                  onNavigate={(v) => setView(v)}
                />
                
                {(data || campaignData) && (
                  <div className="mt-8 flex justify-center">
                    <Button 
                      variant="outline" 
                      onClick={() => data ? setView('dashboard') : setView('campaigns')} 
                      className="group border-border text-text-dim hover:text-text-main hover:bg-card"
                    >
                      <ChevronLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
                      Back to Dashboard
                    </Button>
                  </div>
                )}
              </motion.div>
            ) : view === 'dashboard' ? (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.3 }}
                className="w-full"
              >
                {data ? (
                  <Dashboard data={data} />
                ) : (
                  <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border">
                    <p className="text-text-dim mb-4">No performance data has been loaded yet.</p>
                    <Button className="bg-brand-accent hover:bg-brand-accent/90" onClick={() => setView('input')}>
                      <Settings2 className="w-4 h-4 mr-2" />
                      Go to Data Config
                    </Button>
                  </div>
                )}
              </motion.div>
            ) : view === 'trends' ? (
              <motion.div
                key="trends"
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.3 }}
                className="w-full"
              >
                {data ? (
                  <FlowTrends data={data} />
                ) : (
                  <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border">
                    <p className="text-text-dim mb-4">No performance data has been loaded yet.</p>
                    <Button className="bg-brand-accent hover:bg-brand-accent/90" onClick={() => setView('input')}>
                      <Settings2 className="w-4 h-4 mr-2" />
                      Go to Data Config
                    </Button>
                  </div>
                )}
              </motion.div>
            ) : view === 'comparison' ? (
              <motion.div
                key="comparison"
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.3 }}
                className="w-full"
              >
                {data ? (
                  <FlowComparison data={data} />
                ) : (
                  <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border">
                    <p className="text-text-dim mb-4">No performance data has been loaded yet.</p>
                    <Button className="bg-brand-accent hover:bg-brand-accent/90" onClick={() => setView('input')}>
                      <Settings2 className="w-4 h-4 mr-2" />
                      Go to Data Config
                    </Button>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="campaigns"
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.3 }}
                className="w-full"
              >
                {campaignData ? (
                  <CampaignAnalysis data={campaignData} />
                ) : (
                  <div className="text-center py-20 bg-card rounded-xl border border-dashed border-border">
                    <p className="text-text-dim mb-4">No campaign data has been loaded yet.</p>
                    <Button className="bg-brand-accent hover:bg-brand-accent/90" onClick={() => setView('input')}>
                      <Settings2 className="w-4 h-4 mr-2" />
                      Go to Data Config
                    </Button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
