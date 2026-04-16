import React, { useMemo, useState } from 'react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  LabelList
} from 'recharts';
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { AutomationData, TimeGranularity, CalculatedMetrics } from '../types';
import { aggregateData, calculateGrowth, parseKlaviyoDate } from '../lib/data-utils';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  ShoppingCart, 
  MousePointer2, 
  Mail,
  Calendar,
  Filter
} from 'lucide-react';
import { format, parseISO, subYears, subMonths, subWeeks } from 'date-fns';

interface DashboardProps {
  data: AutomationData[];
}

export function Dashboard({ data }: DashboardProps) {
  const [granularity, setGranularity] = useState<TimeGranularity>('month');
  const [selectedFlow, setSelectedFlow] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [metric, setMetric] = useState<keyof CalculatedMetrics>('Revenue');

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

  const flows = useMemo(() => ['all', ...Array.from(new Set(data.map(d => d['Flow Name'])))], [data]);
  const statuses = ['all', 'live', 'manual', 'draft'];

  const aggregatedData = useMemo(() => {
    const startTs = data.find(d => d.Month === startPeriod)?._timestamp;
    const endTs = data.find(d => d.Month === endPeriod)?._timestamp;
    const start = startTs ? new Date(startTs) : undefined;
    const end = endTs ? new Date(endTs) : undefined;
    return aggregateData(data, granularity, selectedFlow, start, end, selectedStatus);
  }, [data, granularity, selectedFlow, startPeriod, endPeriod, selectedStatus]);

  const latest = aggregatedData[aggregatedData.length - 1];
  const previous = aggregatedData[aggregatedData.length - 2];

  const growth = useMemo(() => {
    if (!latest || !previous) return 0;
    return calculateGrowth(latest[metric] as number, previous[metric] as number);
  }, [latest, previous, metric]);

  const formatValue = (val: number, key: string) => {
    if (key === 'Revenue' || key === 'aov') return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (key.includes('Rate') || key === 'Open Rate' || key === 'Click Rate' || key === 'Placed Order Rate') return `${val.toFixed(2)}%`;
    return val.toLocaleString();
  };

  const flowRankingData = useMemo(() => {
    const startTs = data.find(d => d.Month === startPeriod)?._timestamp;
    const endTs = data.find(d => d.Month === endPeriod)?._timestamp;
    
    const filteredRaw = data.filter(d => {
      const statusMatch = !selectedStatus || selectedStatus === 'all' || d.Status?.toLowerCase() === selectedStatus.toLowerCase();
      const ts = d._timestamp;
      const dateMatch = (!startTs || ts >= startTs) && (!endTs || ts <= endTs);
      return statusMatch && dateMatch;
    });

    const flowStats: Record<string, number> = {};
    filteredRaw.forEach(d => {
      const flow = d['Flow Name'];
      if (!flowStats[flow]) flowStats[flow] = 0;
      flowStats[flow] += (d[metric as keyof AutomationData] as number) || 0;
    });

    const sorted = Object.entries(flowStats)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    return {
      top: sorted.slice(0, 10),
      bottom: sorted.slice().reverse().slice(0, 10).reverse()
    };
  }, [data, metric, startPeriod, endPeriod, selectedStatus]);

  const flowComparisonData = flowRankingData.top;

  return (
    <div className="space-y-8">
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim">Klaviyo Flow</label>
          <Select value={selectedFlow} onValueChange={setSelectedFlow}>
            <SelectTrigger className="bg-card border-border text-text-main h-14 text-lg px-4">
              <SelectValue placeholder="Select Flow" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border text-text-main">
              {flows.map(f => <SelectItem key={f} value={f} className="text-lg py-3">{f}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim">Start Period</label>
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
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim">End Period</label>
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
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim">Flow Status</label>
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
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim">Granularity</label>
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
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-[0.2em] text-text-dim">Metric</label>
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
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Revenue', value: latest?.Revenue || 0, key: 'Revenue', icon: DollarSign },
          { label: 'Delivered', value: latest?.Delivered || 0, key: 'Delivered', icon: Mail },
          { label: 'Open Rate', value: latest?.['Open Rate'] || 0, key: 'Open Rate', icon: Mail },
          { label: 'Click Rate', value: latest?.['Click Rate'] || 0, key: 'Click Rate', icon: MousePointer2 },
          { label: 'Orders', value: latest?.['Placed Order'] || 0, key: 'Placed Order', icon: ShoppingCart },
          { label: 'Order Rate', value: latest?.['Placed Order Rate'] || 0, key: 'Placed Order Rate', icon: TrendingUp },
        ].map((m) => {
          const mGrowth = previous ? calculateGrowth(latest[m.key as keyof CalculatedMetrics] as number, previous[m.key as keyof CalculatedMetrics] as number) : 0;
          const Icon = m.icon;
          return (
            <Card key={m.label} className="bg-card border-border shadow-none p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="text-xs text-text-dim uppercase tracking-wider font-bold">{m.label}</div>
                <Icon className="w-8 h-8 text-brand-accent/50" />
              </div>
              <div className="text-3xl font-bold text-text-main mb-2">
                {formatValue(m.value, m.key)}
              </div>
              <div className={`text-xs font-bold flex items-center gap-1 ${mGrowth >= 0 ? 'text-positive' : 'text-negative'}`}>
                {mGrowth >= 0 ? '↑' : '↓'} {Math.abs(mGrowth).toFixed(1)}% {granularity === 'year' ? 'YoY' : granularity === 'month' ? 'MoM' : 'WoW'}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card className="bg-card border-border shadow-none overflow-hidden h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between pb-8">
              <div>
                <CardTitle className="text-lg font-bold text-text-main">
                  {metric.toUpperCase()} PERFORMANCE TREND
                </CardTitle>
                <CardDescription className="text-xs text-text-dim uppercase tracking-wider">
                  Current {metric}: {formatValue(latest?.[metric] as number || 0, metric)}
                </CardDescription>
              </div>
              <Tabs defaultValue="trend" className="bg-bg p-1 rounded-md border border-border">
                <TabsList className="bg-transparent h-10 p-0 gap-1">
                  <TabsTrigger value="trend" className="text-xs h-8 px-5 data-[state=active]:bg-card data-[state=active]:border data-[state=active]:border-border">TREND</TabsTrigger>
                  <TabsTrigger value="funnel" className="text-xs h-8 px-5 data-[state=active]:bg-card data-[state=active]:border data-[state=active]:border-border">FUNNEL</TabsTrigger>
                </TabsList>
              </Tabs>
            </CardHeader>
            <CardContent className="flex-1 min-h-[400px]">
              <Tabs defaultValue="trend" className="h-full w-full">
                <TabsContent value="trend" className="h-full w-full mt-0">
                  <ResponsiveContainer width="100%" height={400}>
                    <AreaChart data={aggregatedData}>
                      <defs>
                        <linearGradient id="colorMetric" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3E8BFF" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#3E8BFF" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2D3139" />
                      <XAxis 
                        dataKey="Month" 
                        tick={{ fontSize: 11, fill: '#9499A1' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis 
                        tick={{ fontSize: 11, fill: '#9499A1' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val) => metric === 'Revenue' || metric === 'aov' ? `$${val}` : val}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1C1F26', 
                          border: '1px solid #2D3139', 
                          borderRadius: '6px',
                          color: '#E2E4E9',
                          fontSize: '13px'
                        }}
                      />
                      <Area 
                        type="monotone" 
                        dataKey={metric} 
                        stroke="#3E8BFF" 
                        strokeWidth={2}
                        fillOpacity={1} 
                        fill="url(#colorMetric)" 
                        animationDuration={1500}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </TabsContent>
                <TabsContent value="funnel" className="h-full w-full mt-0">
                  <ResponsiveContainer width="100%" height={400}>
                    <LineChart data={aggregatedData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2D3139" />
                      <XAxis 
                        dataKey="Month" 
                        tick={{ fontSize: 11, fill: '#9499A1' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis 
                        tick={{ fontSize: 11, fill: '#9499A1' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1C1F26', 
                          border: '1px solid #2D3139', 
                          borderRadius: '6px',
                          color: '#E2E4E9',
                          fontSize: '13px'
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', paddingTop: '20px' }} />
                      <Line type="monotone" dataKey="Open Rate" stroke="#22C55E" strokeWidth={2} dot={false} name="Open Rate %" />
                      <Line type="monotone" dataKey="Click Rate" stroke="#3E8BFF" strokeWidth={2} dot={false} name="Click Rate %" />
                      <Line type="monotone" dataKey="Placed Order Rate" stroke="#EF4444" strokeWidth={2} dot={false} name="Order Rate %" />
                    </LineChart>
                  </ResponsiveContainer>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card className="h-full bg-card border-border shadow-none">
            <CardHeader className="pb-6">
              <CardTitle className="text-lg font-bold text-text-main uppercase tracking-widest">FLOW COMPARISON</CardTitle>
              <CardDescription className="text-xs text-text-dim uppercase tracking-wider">Top flows by {metric}</CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  layout="vertical" 
                  data={flowComparisonData}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#2D3139" />
                  <XAxis type="number" hide />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    tick={{ fontSize: 11, fill: '#9499A1' }}
                    axisLine={false}
                    tickLine={false}
                    width={120}
                  />
                  <Tooltip 
                    cursor={{ fill: '#0D0E12', opacity: 0.4 }}
                    contentStyle={{ 
                      backgroundColor: '#1C1F26', 
                      border: '1px solid #2D3139', 
                      borderRadius: '6px',
                      color: '#E2E4E9',
                      fontSize: '13px'
                    }}
                  />
                  <Bar dataKey="value" fill="#3E8BFF" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Flow Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border shadow-none">
          <CardHeader className="pb-6">
            <CardTitle className="text-lg font-bold text-text-main uppercase tracking-widest">TOP PERFORMING FLOWS</CardTitle>
            <CardDescription className="text-xs text-text-dim uppercase tracking-wider">Highest {metric} for selected period</CardDescription>
          </CardHeader>
          <CardContent className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={flowRankingData.top}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#2D3139" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: '#9499A1' }} axisLine={false} tickLine={false} width={120} />
                <Tooltip 
                  cursor={{ fill: '#0D0E12', opacity: 0.4 }} 
                  contentStyle={{ backgroundColor: '#1C1F26', border: '1px solid #2D3139', fontSize: '13px' }} 
                  formatter={(val: number) => [formatValue(val, metric), metric]}
                />
                <Bar dataKey="value" fill="#22C55E" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-none">
          <CardHeader className="pb-6">
            <CardTitle className="text-lg font-bold text-text-main uppercase tracking-widest">LOWEST PERFORMING FLOWS</CardTitle>
            <CardDescription className="text-xs text-text-dim uppercase tracking-wider">Lowest {metric} for selected period</CardDescription>
          </CardHeader>
          <CardContent className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={flowRankingData.bottom}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#2D3139" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: '#9499A1' }} axisLine={false} tickLine={false} width={120} />
                <Tooltip 
                  cursor={{ fill: '#0D0E12', opacity: 0.4 }} 
                  contentStyle={{ backgroundColor: '#1C1F26', border: '1px solid #2D3139', fontSize: '13px' }} 
                  formatter={(val: number) => [formatValue(val, metric), metric]}
                />
                <Bar dataKey="value" fill="#EF4444" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Deliverability Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border shadow-none">
          <CardHeader className="pb-6">
            <CardTitle className="text-lg font-bold text-text-main uppercase tracking-widest">DELIVERABILITY HEALTH</CardTitle>
            <CardDescription className="text-xs text-text-dim uppercase tracking-wider">Unsub, Bounce, and Complaints</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={aggregatedData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2D3139" />
                <XAxis dataKey="Month" tick={{ fontSize: 11, fill: '#9499A1' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9499A1' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1C1F26', border: '1px solid #2D3139', fontSize: '13px' }} 
                  formatter={(val: number, name: string) => [formatValue(val, name), name]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', textTransform: 'uppercase' }} />
                <Line type="monotone" dataKey="Unsub Rate" stroke="#F59E0B" strokeWidth={2} dot={false} name="Unsub %" />
                <Line type="monotone" dataKey="Bounce Rate" stroke="#EF4444" strokeWidth={2} dot={false} name="Bounce %" />
                <Line type="monotone" dataKey="Complaint Rate" stroke="#6366F1" strokeWidth={2} dot={false} name="Complaints" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-none">
          <CardHeader className="pb-6">
            <CardTitle className="text-lg font-bold text-text-main uppercase tracking-widest">REVENUE CONTRIBUTION</CardTitle>
            <CardDescription className="text-xs text-text-dim uppercase tracking-wider">Flow share of total revenue</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={flowComparisonData.slice(0, 5)}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2D3139" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9499A1' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9499A1' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1C1F26', border: '1px solid #2D3139', fontSize: '13px' }} 
                  formatter={(val: number) => [formatValue(val, metric), metric]}
                />
                <Bar dataKey="value" fill="#3E8BFF" radius={[4, 4, 0, 0]} barSize={40}>
                  <LabelList 
                    dataKey="value" 
                    position="top" 
                    formatter={(val: number) => formatValue(val, metric)}
                    style={{ fill: '#9499A1', fontSize: '10px', fontWeight: 'bold' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Data Table */}
      <Card className="bg-card border-border shadow-none">
        <CardHeader className="pb-6">
          <CardTitle className="text-lg font-bold text-text-main uppercase tracking-widest">KLAVIYO PERFORMANCE LOG</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-border overflow-hidden">
            <Table>
              <TableHeader className="bg-bg/50">
                <TableRow className="border-border hover:bg-transparent h-16">
                  <TableHead className="text-xs uppercase tracking-wider text-text-dim px-6">Month</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-text-dim text-right px-6">Delivered</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-text-dim text-right px-6">Open Rate</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-text-dim text-right px-6">Click Rate</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-text-dim text-right px-6">Orders</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-text-dim text-right px-6">Order Rate</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-text-dim text-right px-6">Revenue</TableHead>
                  <TableHead className="text-xs uppercase tracking-wider text-text-dim text-right px-6">Unsub</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {aggregatedData.slice().reverse().map((row) => (
                  <TableRow key={row.Month} className="border-border hover:bg-bg/30 transition-colors h-16">
                    <TableCell className="font-mono text-sm text-text-main px-6">{row.Month}</TableCell>
                    <TableCell className="font-mono text-sm text-right text-text-dim px-6">{row.Delivered.toLocaleString()}</TableCell>
                    <TableCell className="font-mono text-sm text-right text-positive px-6">{row['Open Rate'].toFixed(2)}%</TableCell>
                    <TableCell className="font-mono text-sm text-right text-brand-accent px-6">{row['Click Rate'].toFixed(2)}%</TableCell>
                    <TableCell className="font-mono text-sm text-right text-text-dim px-6">{row['Placed Order'].toLocaleString()}</TableCell>
                    <TableCell className="font-mono text-sm text-right text-negative px-6">{row['Placed Order Rate'].toFixed(2)}%</TableCell>
                    <TableCell className="font-mono text-sm text-right text-text-main font-bold px-6">${row.Revenue.toLocaleString()}</TableCell>
                    <TableCell className="font-mono text-sm text-right text-text-dim px-6">{row['Unsub Rate'].toFixed(2)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
