import React, { useMemo, useState } from 'react';
import { 
  LineChart, 
  Line, 
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  CardDescription
} from '@/components/ui/card';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { AutomationData, CalculatedMetrics, TimeGranularity } from '../types';
import { aggregateData, parseKlaviyoDate } from '../lib/data-utils';
import { TrendingUp, Activity, Filter, Calendar } from 'lucide-react';

interface FlowTrendsProps {
  data: AutomationData[];
}

export function FlowTrends({ data }: FlowTrendsProps) {
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [metric, setMetric] = useState<keyof CalculatedMetrics>('Revenue');
  const [granularity, setGranularity] = useState<TimeGranularity>('week');

  const availablePeriods = useMemo(() => {
    const periods = Array.from(new Set(data.map(d => d.Month)));
    return periods.sort((a, b) => {
      const tsA = data.find(d => d.Month === a)?._timestamp || 0;
      const tsB = data.find(d => d.Month === b)?._timestamp || 0;
      return tsA - tsB;
    });
  }, [data]);

  const [startPeriod, setStartPeriod] = useState<string>(availablePeriods[0] || '');
  const [endPeriod, setEndPeriod] = useState<string>(availablePeriods[availablePeriods.length - 1] || '');

  const statuses = ['all', 'live', 'manual', 'draft'];

  const flowNames = useMemo(() => {
    const names = Array.from(new Set(data.map(d => d['Flow Name'])));
    return names.sort();
  }, [data]);

  const flowTrends = useMemo(() => {
    const startTs = data.find(d => d.Month === startPeriod)?._timestamp;
    const endTs = data.find(d => d.Month === endPeriod)?._timestamp;

    // 1. Pre-filter data by date and status once
    const filteredData = data.filter(d => {
      const statusMatch = selectedStatus === 'all' || d.Status?.toLowerCase() === selectedStatus.toLowerCase();
      const ts = d._timestamp;
      const dateMatch = (!startTs || ts >= startTs) && (!endTs || ts <= endTs);
      return statusMatch && dateMatch;
    });

    // 2. Group by flow name
    const flowsMap = new Map<string, AutomationData[]>();
    filteredData.forEach(d => {
      const name = d['Flow Name'];
      if (!flowsMap.has(name)) flowsMap.set(name, []);
      flowsMap.get(name)!.push(d);
    });

    // 3. Aggregate each group
    const results = Array.from(flowsMap.entries()).map(([flowName, rawFlowData]) => {
      const flowData = aggregateData(rawFlowData, granularity, flowName);
      
      if (flowData.length === 0) return null;

      const isRate = metric.includes('Rate') || metric === 'Open Rate' || metric === 'Click Rate' || metric === 'Placed Order Rate';
      
      let totalValue = 0;
      if (isRate) {
        // For rates, calculate overall weighted average
        const totalDelivered = flowData.reduce((sum, d) => sum + d.Delivered, 0);
        if (totalDelivered > 0) {
          if (metric === 'Open Rate') {
            const totalOpens = flowData.reduce((sum, d) => sum + d['Unique Opens'], 0);
            totalValue = (totalOpens / totalDelivered) * 100;
          } else if (metric === 'Click Rate') {
            const totalClicks = flowData.reduce((sum, d) => sum + d['Unique Clicks'], 0);
            totalValue = (totalClicks / totalDelivered) * 100;
          } else if (metric === 'Placed Order Rate') {
            const totalOrders = flowData.reduce((sum, d) => sum + d['Placed Order'], 0);
            totalValue = (totalOrders / totalDelivered) * 100;
          } else {
            // Fallback to simple average for other rates
            totalValue = flowData.reduce((sum, d) => sum + (Number(d[metric]) || 0), 0) / flowData.length;
          }
        }
      } else {
        // For volumes, sum is correct
        totalValue = flowData.reduce((sum, d) => sum + (Number(d[metric]) || 0), 0);
      }

      const latestValue = Number(flowData[flowData.length - 1][metric]) || 0;
      const firstValue = Number(flowData[0][metric]) || 0;
      const change = firstValue !== 0 ? ((latestValue - firstValue) / firstValue) * 100 : 0;

      return {
        name: flowName,
        data: flowData,
        total: totalValue,
        change,
        latestValue,
        status: rawFlowData[0].Status || 'Unknown',
        isRate
      };
    }).filter((f): f is NonNullable<typeof f> => f !== null);

    return results.sort((a, b) => b.total - a.total);
  }, [data, granularity, startPeriod, endPeriod, selectedStatus, metric]);

  const formatValue = (val: number, key: string) => {
    if (key === 'Revenue' || key === 'aov') return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (key.includes('Rate') || key === 'Open Rate' || key === 'Click Rate' || key === 'Placed Order Rate') return `${val.toFixed(2)}%`;
    return val.toLocaleString();
  };

  return (
    <div className="space-y-8">
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim flex items-center gap-2">
            <Calendar className="w-3 h-3" /> Start Period
          </label>
          <Select value={startPeriod} onValueChange={setStartPeriod}>
            <SelectTrigger className="bg-card border-border text-text-main h-14 text-lg px-4">
              <SelectValue placeholder="Start" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border text-text-main">
              {availablePeriods.map(p => <SelectItem key={p} value={p} className="text-lg py-3">{p}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim flex items-center gap-2">
            <Calendar className="w-3 h-3" /> End Period
          </label>
          <Select value={endPeriod} onValueChange={setEndPeriod}>
            <SelectTrigger className="bg-card border-border text-text-main h-14 text-lg px-4">
              <SelectValue placeholder="End" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border text-text-main">
              {availablePeriods.map(p => <SelectItem key={p} value={p} className="text-lg py-3">{p}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim flex items-center gap-2">
            <TrendingUp className="w-3 h-3" /> Metric
          </label>
          <Select value={metric} onValueChange={(v) => setMetric(v as keyof CalculatedMetrics)}>
            <SelectTrigger className="bg-card border-border text-text-main h-14 text-lg px-4">
              <SelectValue placeholder="Select Metric" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border text-text-main">
              <SelectItem value="Revenue" className="text-lg py-3">Revenue</SelectItem>
              <SelectItem value="Placed Order" className="text-lg py-3">Orders</SelectItem>
              <SelectItem value="Delivered" className="text-lg py-3">Delivered</SelectItem>
              <SelectItem value="Unique Opens" className="text-lg py-3">Opens</SelectItem>
              <SelectItem value="Open Rate" className="text-lg py-3">Open %</SelectItem>
              <SelectItem value="Unique Clicks" className="text-lg py-3">Clicks</SelectItem>
              <SelectItem value="Click Rate" className="text-lg py-3">Click %</SelectItem>
              <SelectItem value="Placed Order Rate" className="text-lg py-3">Order %</SelectItem>
              <SelectItem value="aov" className="text-lg py-3">AOV</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim flex items-center gap-2">
            <Filter className="w-3 h-3" /> Status
          </label>
          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
            <SelectTrigger className="bg-card border-border text-text-main h-14 text-lg px-4">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border text-text-main">
              {statuses.map(s => <SelectItem key={s} value={s} className="text-lg py-3 uppercase">{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim flex items-center gap-2">
            <Activity className="w-3 h-3" /> Granularity
          </label>
          <Select value={granularity} onValueChange={(v) => setGranularity(v as TimeGranularity)}>
            <SelectTrigger className="bg-card border-border text-text-main h-14 text-lg px-4">
              <SelectValue placeholder="Select Granularity" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border text-text-main">
              <SelectItem value="day" className="text-lg py-3">Daily</SelectItem>
              <SelectItem value="week" className="text-lg py-3">Weekly</SelectItem>
              <SelectItem value="month" className="text-lg py-3">Monthly</SelectItem>
              <SelectItem value="year" className="text-lg py-3">Yearly</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Trends List */}
      <div className="space-y-4">
        {flowTrends.map((flow) => (
          <Card key={flow.name} className="bg-card border-border shadow-none hover:border-brand-accent/50 transition-colors group">
            <CardContent className="p-6">
              <div className="flex flex-col lg:flex-row items-center gap-8">
                {/* Flow Info */}
                <div className="w-full lg:w-1/4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${flow.status.toLowerCase() === 'live' ? 'bg-positive' : 'bg-text-dim'}`} />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-text-dim">{flow.status}</span>
                  </div>
                  <h3 className="text-xl font-bold text-text-main group-hover:text-brand-accent transition-colors truncate" title={flow.name}>
                    {flow.name}
                  </h3>
                  <div className="flex items-center gap-4">
                    <div className="text-sm">
                      <span className="text-text-dim uppercase text-[10px] font-bold block">Latest {metric}</span>
                      <span className="text-text-main font-mono">{formatValue(flow.latestValue, metric)}</span>
                    </div>
                    <div className="text-sm">
                      <span className="text-text-dim uppercase text-[10px] font-bold block">Trend</span>
                      <span className={`font-mono ${flow.change >= 0 ? 'text-positive' : 'text-negative'}`}>
                        {flow.change >= 0 ? '+' : ''}{flow.change.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sparkline */}
                <div className="flex-1 h-24 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={flow.data}>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1C1F26', border: '1px solid #2D3139', fontSize: '12px', borderRadius: '4px' }}
                        formatter={(val: number) => [formatValue(val, metric), metric]}
                        labelStyle={{ color: '#9499A1', marginBottom: '4px' }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey={metric} 
                        stroke={flow.change >= 0 ? '#22C55E' : '#EF4444'} 
                        strokeWidth={2} 
                        dot={false}
                        animationDuration={1000}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Summary Stat */}
                <div className="w-full lg:w-1/6 text-right">
                  <span className="text-text-dim uppercase text-[10px] font-bold block">
                    {flow.isRate ? 'Overall' : 'Total'} {metric}
                  </span>
                  <span className="text-2xl font-bold text-text-main font-mono">
                    {formatValue(flow.total, metric)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {flowTrends.length === 0 && (
          <div className="text-center py-20 bg-card/30 rounded-xl border border-dashed border-border">
            <p className="text-text-dim">No flows match the selected filters for this period.</p>
          </div>
        )}
      </div>
    </div>
  );
}
