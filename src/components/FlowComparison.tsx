import React, { useMemo, useState, useRef } from 'react';
import { AutomationData, CalculatedMetrics } from '../types';
import { aggregateData, parseKlaviyoDate } from '../lib/data-utils';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from 'date-fns';
import { 
  ArrowDownRight, 
  ArrowUpRight, 
  Calendar,
  ArrowRight
} from 'lucide-react';

interface FlowComparisonProps {
  data: AutomationData[];
}

export function FlowComparison({ data }: FlowComparisonProps) {
  const [selectedStatus, setSelectedStatus] = useState('all');
  const scrollRefs = useRef<(HTMLDivElement | null)[]>([]);
  
  const availablePeriods = useMemo(() => {
    const periods = Array.from(new Set(data.map(d => d.Month)));
    return periods.sort((a, b) => {
      const tsA = data.find(d => d.Month === a)?._timestamp || 0;
      const tsB = data.find(d => d.Month === b)?._timestamp || 0;
      return tsA - tsB;
    });
  }, [data]);

  // Baseline Range
  const [baselineStart, setBaselineStart] = useState<Date>(() => {
    const ts = data.find(d => d.Month === availablePeriods[0])?._timestamp || Date.now();
    return new Date(ts);
  });
  const [baselineEnd, setBaselineEnd] = useState<Date>(() => {
    const period = availablePeriods[Math.floor(availablePeriods.length / 2)] || availablePeriods[0];
    const ts = data.find(d => d.Month === period)?._timestamp || Date.now();
    return new Date(ts);
  });
  
  // Current Range
  const [currentStart, setCurrentStart] = useState<Date>(() => {
    const period = availablePeriods[Math.floor(availablePeriods.length / 2) + 1] || availablePeriods[0];
    const ts = data.find(d => d.Month === period)?._timestamp || Date.now();
    return new Date(ts);
  });
  const [currentEnd, setCurrentEnd] = useState<Date>(() => {
    const period = availablePeriods[availablePeriods.length - 1];
    const ts = data.find(d => d.Month === period)?._timestamp || Date.now();
    return new Date(ts);
  });

  const comparisons = useMemo(() => {
    const flowNames = Array.from(new Set(data.map(d => d['Flow Name'])));
    
    return flowNames.map(name => {
      const baselineData = aggregateData(
        data.filter(d => d['Flow Name'] === name),
        'month', 
        name,
        baselineStart,
        baselineEnd,
        selectedStatus
      );

      const currentData = aggregateData(
        data.filter(d => d['Flow Name'] === name),
        'month',
        name,
        currentStart,
        currentEnd,
        selectedStatus
      );

      // We need to aggregate the results of aggregateData if it returned multiple periods
      const aggregateResult = (results: CalculatedMetrics[]) => {
        if (results.length === 0) return null;
        const totalDelivered = results.reduce((sum, r) => sum + r.Delivered, 0);
        const totalOpens = results.reduce((sum, r) => sum + r['Unique Opens'], 0);
        const totalClicks = results.reduce((sum, r) => sum + r['Unique Clicks'], 0);
        const totalOrders = results.reduce((sum, r) => sum + r['Placed Order'], 0);
        const totalRevenue = results.reduce((sum, r) => sum + r.Revenue, 0);

        return {
          Delivered: totalDelivered,
          'Unique Opens': totalOpens,
          'Unique Clicks': totalClicks,
          'Placed Order': totalOrders,
          Revenue: totalRevenue,
          'Open Rate': totalDelivered > 0 ? (totalOpens / totalDelivered) * 100 : 0,
          'Click Rate': totalDelivered > 0 ? (totalClicks / totalDelivered) * 100 : 0,
          'Placed Order Rate': totalDelivered > 0 ? (totalOrders / totalDelivered) * 100 : 0,
          aov: totalOrders > 0 ? totalRevenue / totalOrders : 0
        } as CalculatedMetrics;
      };

      const bAgg = aggregateResult(baselineData);
      const cAgg = aggregateResult(currentData);

      if (!bAgg || !cAgg) return null;

      return {
        name,
        baseline: bAgg,
        current: cAgg,
        status: data.find(d => d['Flow Name'] === name)?.Status || 'Unknown'
      };
    }).filter((c): c is NonNullable<typeof c> => c !== null)
      .sort((a, b) => b.current.Revenue - a.current.Revenue);
  }, [data, baselineStart, baselineEnd, currentStart, currentEnd, selectedStatus]);

  const handleSyncScroll = (e: React.UIEvent<HTMLDivElement>, index: number) => {
    const scrollLeft = e.currentTarget.scrollLeft;
    scrollRefs.current.forEach((ref, i) => {
      if (ref && i !== index) {
        ref.scrollLeft = scrollLeft;
      }
    });
  };

  const renderDelta = (current: number, baseline: number, isRate: boolean = false) => {
    const delta = current - baseline;
    const deltaPct = baseline !== 0 ? (delta / baseline) * 100 : 0;
    const isPositive = delta >= 0;

    return (
      <div className="flex flex-col items-end">
        <div className={`flex items-center gap-1 text-[11px] font-bold ${isPositive ? 'text-positive' : 'text-negative'}`}>
          {isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          {Math.abs(deltaPct).toFixed(1)}%
        </div>
        <div className="text-[9px] text-text-dim">
          {isPositive ? '+' : ''}{isRate ? delta.toFixed(2) + '%' : delta.toLocaleString()}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Range Controls */}
      <div className="bg-card p-6 rounded-xl border border-border shadow-sm space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Baseline Range */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-text-dim" />
              <span className="text-xs font-bold uppercase tracking-widest text-text-dim">Baseline Period Range</span>
            </div>
            <div className="flex items-center gap-3">
              <Popover>
                <PopoverTrigger
                  render={
                    <Button variant="outline" className="flex-1 bg-bg border-border justify-start font-normal" />
                  }
                >
                  {baselineStart ? format(baselineStart, "PPP") : <span>Pick a date</span>}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={baselineStart}
                    onSelect={(date) => date && setBaselineStart(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <ArrowRight className="w-4 h-4 text-text-dim/30" />
              <Popover>
                <PopoverTrigger
                  render={
                    <Button variant="outline" className="flex-1 bg-bg border-border justify-start font-normal" />
                  }
                >
                  {baselineEnd ? format(baselineEnd, "PPP") : <span>Pick a date</span>}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={baselineEnd}
                    onSelect={(date) => date && setBaselineEnd(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Current Range */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-accent" />
              <span className="text-xs font-bold uppercase tracking-widest text-brand-accent">Current Period Range</span>
            </div>
            <div className="flex items-center gap-3">
              <Popover>
                <PopoverTrigger
                  render={
                    <Button variant="outline" className="flex-1 bg-bg border-border justify-start font-normal" />
                  }
                >
                  {currentStart ? format(currentStart, "PPP") : <span>Pick a date</span>}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={currentStart}
                    onSelect={(date) => date && setCurrentStart(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <ArrowRight className="w-4 h-4 text-text-dim/30" />
              <Popover>
                <PopoverTrigger
                  render={
                    <Button variant="outline" className="flex-1 bg-bg border-border justify-start font-normal" />
                  }
                >
                  {currentEnd ? format(currentEnd, "PPP") : <span>Pick a date</span>}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={currentEnd}
                    onSelect={(date) => date && setCurrentEnd(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-border/50 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-widest text-text-dim font-bold">Status Filter</label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="w-[280px] bg-bg border-border h-14 text-lg font-bold">
                  <SelectValue placeholder="ALL" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">ALL</SelectItem>
                  <SelectItem value="live">LIVE</SelectItem>
                  <SelectItem value="manual">MANUAL</SelectItem>
                  <SelectItem value="draft">DRAFT</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="text-[10px] text-text-dim font-medium italic">
            * Comparing {comparisons.length} flows across selected ranges
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="space-y-4">
        {comparisons.map((flow, index) => (
          <Card key={flow.name} className="overflow-hidden border-border hover:border-brand-accent/30 transition-all group bg-card">
            <CardContent className="p-0">
              <div className="flex flex-col xl:flex-row">
                {/* Flow Info */}
                <div className="xl:w-1/5 p-5 border-b xl:border-b-0 xl:border-r border-border bg-bg/30">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${
                      flow.status.toLowerCase() === 'live' ? 'bg-positive/10 text-positive' : 
                      flow.status.toLowerCase() === 'manual' ? 'bg-brand-accent/10 text-brand-accent' : 
                      'bg-text-dim/10 text-text-dim'
                    }`}>
                      {flow.status}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-text-main leading-tight mb-4 line-clamp-2">{flow.name}</h3>
                </div>

                {/* Metrics Grid */}
                <div 
                  ref={el => scrollRefs.current[index] = el}
                  onScroll={(e) => handleSyncScroll(e, index)}
                  className="flex-1 p-5 overflow-x-auto no-scrollbar"
                >
                  <div className="flex items-center gap-12 min-w-max">
                    {/* Delivered */}
                    <div className="space-y-1 shrink-0">
                      <span className="text-[9px] uppercase tracking-widest text-text-dim font-bold">Delivered</span>
                      <div className="flex items-baseline gap-4">
                        <span className="text-xl font-bold font-mono">{flow.current.Delivered.toLocaleString()}</span>
                        {renderDelta(flow.current.Delivered, flow.baseline.Delivered)}
                      </div>
                    </div>

                    {/* Opens */}
                    <div className="space-y-1 shrink-0">
                      <span className="text-[9px] uppercase tracking-widest text-text-dim font-bold">Opens</span>
                      <div className="flex items-baseline gap-4">
                        <span className="text-xl font-bold font-mono">{flow.current['Unique Opens'].toLocaleString()}</span>
                        {renderDelta(flow.current['Unique Opens'], flow.baseline['Unique Opens'])}
                      </div>
                    </div>

                    {/* Open Rate */}
                    <div className="space-y-1 shrink-0">
                      <span className="text-[9px] uppercase tracking-widest text-text-dim font-bold">Open Rate</span>
                      <div className="flex items-baseline gap-4">
                        <span className="text-xl font-bold font-mono">{flow.current['Open Rate'].toFixed(1)}%</span>
                        {renderDelta(flow.current['Open Rate'], flow.baseline['Open Rate'], true)}
                      </div>
                    </div>

                    {/* Clicks */}
                    <div className="space-y-1 shrink-0">
                      <span className="text-[9px] uppercase tracking-widest text-text-dim font-bold">Clicks</span>
                      <div className="flex items-baseline gap-4">
                        <span className="text-xl font-bold font-mono">{flow.current['Unique Clicks'].toLocaleString()}</span>
                        {renderDelta(flow.current['Unique Clicks'], flow.baseline['Unique Clicks'])}
                      </div>
                    </div>

                    {/* Click Rate */}
                    <div className="space-y-1 shrink-0">
                      <span className="text-[9px] uppercase tracking-widest text-text-dim font-bold">CTR</span>
                      <div className="flex items-baseline gap-4">
                        <span className="text-xl font-bold font-mono">{flow.current['Click Rate'].toFixed(1)}%</span>
                        {renderDelta(flow.current['Click Rate'], flow.baseline['Click Rate'], true)}
                      </div>
                    </div>

                    {/* Orders */}
                    <div className="space-y-1 shrink-0">
                      <span className="text-[9px] uppercase tracking-widest text-text-dim font-bold">Orders</span>
                      <div className="flex items-baseline gap-4">
                        <span className="text-xl font-bold font-mono">{flow.current['Placed Order'].toLocaleString()}</span>
                        {renderDelta(flow.current['Placed Order'], flow.baseline['Placed Order'])}
                      </div>
                    </div>

                    {/* Conversion Rate */}
                    <div className="space-y-1 shrink-0">
                      <span className="text-[9px] uppercase tracking-widest text-text-dim font-bold">Conversion Rate</span>
                      <div className="flex items-baseline gap-4">
                        <span className="text-xl font-bold font-mono">{flow.current['Placed Order Rate'].toFixed(1)}%</span>
                        {renderDelta(flow.current['Placed Order Rate'], flow.baseline['Placed Order Rate'], true)}
                      </div>
                    </div>

                    {/* Revenue */}
                    <div className="space-y-1 shrink-0">
                      <span className="text-[9px] uppercase tracking-widest text-text-dim font-bold">Revenue</span>
                      <div className="flex items-baseline gap-4">
                        <span className="text-xl font-bold font-mono">${flow.current.Revenue.toLocaleString()}</span>
                        {renderDelta(flow.current.Revenue, flow.baseline.Revenue)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
