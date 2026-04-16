import React, { useMemo, useState } from 'react';
import { CampaignData } from '../types';
import { parseKlaviyoDate } from '../lib/data-utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format, isWithinInterval, startOfDay, endOfDay, isValid, getDay, getHours, startOfWeek } from 'date-fns';
import { 
  Megaphone, 
  Mail, 
  MessageSquare, 
  TrendingUp, 
  Users, 
  DollarSign, 
  ShoppingCart,
  Calendar,
  ArrowRight,
  Filter,
  BarChart3,
  Table as TableIcon,
  ShieldAlert,
  TrendingDown,
  Award,
  Activity,
  ArrowUp,
  ArrowDown,
  Clock
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  LineChart,
  Line,
  Legend,
  PieChart,
  Pie
} from 'recharts';

interface CampaignAnalysisProps {
  data: CampaignData[];
}

export function CampaignAnalysis({ data }: CampaignAnalysisProps) {
  const [channelFilter, setChannelFilter] = useState<'All' | 'Email' | 'SMS'>('All');
  const [deliverabilityGroupBy, setDeliverabilityGroupBy] = useState<'Date' | 'Week' | 'DayOfWeek' | 'Hour' | 'Segment' | 'Channel'>('Date');
  const [performanceGroupBy, setPerformanceGroupBy] = useState<'Date' | 'Week' | 'DayOfWeek' | 'Hour' | 'Segment' | 'Channel'>('DayOfWeek');
  const [performanceMetric, setPerformanceMetric] = useState<'Revenue' | 'Orders' | 'Clicks' | 'Opens'>('Revenue');
  
  // Date Range State
  const sortedDates = useMemo(() => {
    return data
      .map(d => d._timestamp)
      .filter(ts => ts > 0)
      .sort((a, b) => a - b)
      .map(ts => new Date(ts));
  }, [data]);

  const [startDate, setStartDate] = useState<Date>(sortedDates[0] || new Date());
  const [endDate, setEndDate] = useState<Date>(sortedDates[sortedDates.length - 1] || new Date());

  const filteredData = useMemo(() => {
    const startTs = startOfDay(startDate).getTime();
    const endTs = endOfDay(endDate).getTime();

    return data.filter(d => {
      const ts = d._timestamp;
      if (ts === 0) return false;

      const inRange = ts >= startTs && ts <= endTs;
      const matchChannel = channelFilter === 'All' || d.Channel === channelFilter;
      return inRange && matchChannel;
    });
  }, [data, startDate, endDate, channelFilter]);

  const kpis = useMemo(() => {
    const totalRevenue = filteredData.reduce((sum, d) => sum + d.Revenue, 0);
    const totalRecipients = filteredData.reduce((sum, d) => sum + d['Total Recipients'], 0);
    const totalOrders = filteredData.reduce((sum, d) => sum + d['Unique Placed Order'], 0);
    
    // Email specific
    const emailData = filteredData.filter(d => d.Channel === 'Email');
    const totalEmailOpens = emailData.reduce((sum, d) => sum + (typeof d['Unique Opens'] === 'number' ? d['Unique Opens'] : 0), 0);
    const totalEmailDelivered = emailData.reduce((sum, d) => sum + d['Total Recipients'], 0);

    return {
      revenue: totalRevenue,
      recipients: totalRecipients,
      orders: totalOrders,
      conversionRate: totalRecipients > 0 ? (totalOrders / totalRecipients) * 100 : 0,
      aov: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      emailOpenRate: totalEmailDelivered > 0 ? (totalEmailOpens / totalEmailDelivered) * 100 : 0
    };
  }, [filteredData]);

  const deliverabilityStats = useMemo(() => {
    const totalRecipients = filteredData.reduce((sum, d) => sum + d['Total Recipients'], 0);
    const totalUnsubs = filteredData.reduce((sum, d) => sum + d.Unsubscribes, 0);
    const totalSpam = filteredData.reduce((sum, d) => sum + d['Spam Complaints'], 0);
    const totalBounces = filteredData.reduce((sum, d) => sum + d.Bounces, 0);

    return {
      unsubs: totalUnsubs,
      unsubRate: totalRecipients > 0 ? (totalUnsubs / totalRecipients) * 100 : 0,
      spam: totalSpam,
      spamRate: totalRecipients > 0 ? (totalSpam / totalRecipients) * 100 : 0,
      bounces: totalBounces,
      bounceRate: totalRecipients > 0 ? (totalBounces / totalRecipients) * 100 : 0
    };
  }, [filteredData]);

  const topPerformers = useMemo(() => {
    return {
      revenue: [...filteredData].sort((a, b) => b.Revenue - a.Revenue).slice(0, 3),
      orders: [...filteredData].sort((a, b) => b['Unique Placed Order'] - a['Unique Placed Order']).slice(0, 3),
      clicks: [...filteredData].sort((a, b) => b['Unique Clicks'] - a['Unique Clicks']).slice(0, 3),
      opens: [...filteredData].filter(d => d.Channel === 'Email').sort((a, b) => (b['Unique Opens'] as number) - (a['Unique Opens'] as number)).slice(0, 3)
    };
  }, [filteredData]);

  const segmentPerformance = useMemo(() => {
    const segments: Record<string, { name: string, revenue: number, orders: number, recipients: number }> = {};
    
    filteredData.forEach(d => {
      if (!segments[d.List]) {
        segments[d.List] = { name: d.List, revenue: 0, orders: 0, recipients: 0 };
      }
      segments[d.List].revenue += d.Revenue;
      segments[d.List].orders += d['Unique Placed Order'];
      segments[d.List].recipients += d['Total Recipients'];
    });

    const sorted = Object.values(segments).sort((a, b) => b.revenue - a.revenue);
    return {
      top: sorted.slice(0, 5),
      bottom: sorted.slice(-5).reverse()
    };
  }, [filteredData]);

  const chartData = useMemo(() => {
    // Group by day
    const grouped: Record<string, { date: string, Revenue: number, Orders: number, timestamp: number }> = {};
    
    filteredData.forEach(d => {
      const date = new Date(d._timestamp);
      const dateStr = format(date, 'MMM dd');
      if (!grouped[dateStr]) {
        grouped[dateStr] = { date: dateStr, Revenue: 0, Orders: 0, timestamp: startOfDay(date).getTime() };
      }
      grouped[dateStr].Revenue += d.Revenue;
      grouped[dateStr].Orders += d['Unique Placed Order'];
    });

    return Object.values(grouped).sort((a, b) => a.timestamp - b.timestamp);
  }, [filteredData]);

  const channelPerformance = useMemo(() => {
    const email = filteredData.filter(d => d.Channel === 'Email');
    const sms = filteredData.filter(d => d.Channel === 'SMS');

    const calc = (arr: CampaignData[]) => ({
      revenue: arr.reduce((sum, d) => sum + d.Revenue, 0),
      orders: arr.reduce((sum, d) => sum + d['Unique Placed Order'], 0),
      recipients: arr.reduce((sum, d) => sum + d['Total Recipients'], 0),
      opens: arr.reduce((sum, d) => sum + (typeof d['Unique Opens'] === 'number' ? d['Unique Opens'] : 0), 0),
      clicks: arr.reduce((sum, d) => sum + d['Unique Clicks'], 0)
    });

    const emailStats = calc(email);
    const smsStats = calc(sms);

    return [
      { 
        name: 'Email', 
        revenue: emailStats.revenue, 
        orders: emailStats.orders, 
        recipients: emailStats.recipients,
        opens: emailStats.opens,
        clicks: emailStats.clicks,
        cr: emailStats.recipients > 0 ? (emailStats.orders / emailStats.recipients) * 100 : 0,
        ctr: emailStats.recipients > 0 ? (emailStats.clicks / emailStats.recipients) * 100 : 0,
        aov: emailStats.orders > 0 ? emailStats.revenue / emailStats.orders : 0
      },
      { 
        name: 'SMS', 
        revenue: smsStats.revenue, 
        orders: smsStats.orders, 
        recipients: smsStats.recipients,
        opens: 0,
        clicks: smsStats.clicks,
        cr: smsStats.recipients > 0 ? (smsStats.orders / smsStats.recipients) * 100 : 0,
        ctr: smsStats.recipients > 0 ? (smsStats.clicks / smsStats.recipients) * 100 : 0,
        aov: smsStats.orders > 0 ? smsStats.revenue / smsStats.orders : 0
      }
    ];
  }, [filteredData]);

  const groupedDeliverability = useMemo(() => {
    const groups: Record<string, { label: string, unsubs: number, spam: number, bounces: number, recipients: number, timestamp?: number }> = {};
    
    filteredData.forEach(d => {
      const date = new Date(d._timestamp);
      let key = '';
      let label = '';
      
      switch (deliverabilityGroupBy) {
        case 'Date':
          key = format(date, 'yyyy-MM-dd');
          label = format(date, 'MMM dd');
          break;
        case 'Week':
          key = format(startOfWeek(date), 'yyyy-MM-dd');
          label = `Wk ${format(startOfWeek(date), 'MM/dd')}`;
          break;
        case 'DayOfWeek':
          key = String(getDay(date));
          label = format(date, 'EEE');
          break;
        case 'Hour':
          key = String(getHours(date));
          label = format(date, 'ha');
          break;
        case 'Segment':
          key = d.List;
          label = d.List;
          break;
        case 'Channel':
          key = d.Channel;
          label = d.Channel;
          break;
      }

      if (!groups[key]) {
        groups[key] = { label, unsubs: 0, spam: 0, bounces: 0, recipients: 0, timestamp: date.getTime() };
      }
      groups[key].unsubs += d.Unsubscribes;
      groups[key].spam += d['Spam Complaints'];
      groups[key].bounces += d.Bounces;
      groups[key].recipients += d['Total Recipients'];
    });

    return Object.values(groups).sort((a, b) => {
      if (deliverabilityGroupBy === 'Hour') {
        const hA = (a.timestamp ? getHours(new Date(a.timestamp)) : 0);
        const hB = (b.timestamp ? getHours(new Date(b.timestamp)) : 0);
        return hA - hB;
      }
      if (deliverabilityGroupBy === 'DayOfWeek') {
        const dA = (a.timestamp ? getDay(new Date(a.timestamp)) : 0);
        const dB = (b.timestamp ? getDay(new Date(b.timestamp)) : 0);
        return dA - dB;
      }
      return (a.timestamp || 0) - (b.timestamp || 0);
    });
  }, [filteredData, deliverabilityGroupBy]);

  const groupedPerformance = useMemo(() => {
    const groups: Record<string, { label: string, Revenue: number, Orders: number, Clicks: number, Opens: number, recipients: number, timestamp?: number }> = {};
    
    filteredData.forEach(d => {
      const date = new Date(d._timestamp);
      let key = '';
      let label = '';
      
      switch (performanceGroupBy) {
        case 'Date':
          key = format(date, 'yyyy-MM-dd');
          label = format(date, 'MMM dd');
          break;
        case 'Week':
          key = format(startOfWeek(date), 'yyyy-MM-dd');
          label = `Wk ${format(startOfWeek(date), 'MM/dd')}`;
          break;
        case 'DayOfWeek':
          key = String(getDay(date));
          label = format(date, 'EEE');
          break;
        case 'Hour':
          key = String(getHours(date));
          label = format(date, 'ha');
          break;
        case 'Segment':
          key = d.List;
          label = d.List;
          break;
        case 'Channel':
          key = d.Channel;
          label = d.Channel;
          break;
      }

      if (!groups[key]) {
        groups[key] = { label, Revenue: 0, Orders: 0, Clicks: 0, Opens: 0, recipients: 0, timestamp: date.getTime() };
      }
      groups[key].Revenue += d.Revenue;
      groups[key].Orders += d['Unique Placed Order'];
      groups[key].Clicks += d['Unique Clicks'];
      groups[key].Opens += typeof d['Unique Opens'] === 'number' ? d['Unique Opens'] : 0;
      groups[key].recipients += d['Total Recipients'];
    });

    const results = Object.values(groups).sort((a, b) => {
      if (performanceGroupBy === 'Hour') {
        const hA = (a.timestamp ? getHours(new Date(a.timestamp)) : 0);
        const hB = (b.timestamp ? getHours(new Date(b.timestamp)) : 0);
        return hA - hB;
      }
      if (performanceGroupBy === 'DayOfWeek') {
        const dA = (a.timestamp ? getDay(new Date(a.timestamp)) : 0);
        const dB = (b.timestamp ? getDay(new Date(b.timestamp)) : 0);
        return dA - dB;
      }
      return (a.timestamp || 0) - (b.timestamp || 0);
    });

    return results;
  }, [filteredData, performanceGroupBy]);

  const timingAnalysis = useMemo(() => {
    const days: Record<string, { name: string, revenue: number, orders: number }> = {};
    const hours: Record<string, { name: string, revenue: number, orders: number }> = {};

    filteredData.forEach(d => {
      const date = new Date(d._timestamp);
      const day = format(date, 'EEEE');
      const hour = format(date, 'ha');

      if (!days[day]) days[day] = { name: day, revenue: 0, orders: 0 };
      if (!hours[hour]) hours[hour] = { name: hour, revenue: 0, orders: 0 };

      days[day].revenue += d.Revenue;
      days[day].orders += d['Unique Placed Order'];
      hours[hour].revenue += d.Revenue;
      hours[hour].orders += d['Unique Placed Order'];
    });

    const sortedDays = Object.values(days).sort((a, b) => b.revenue - a.revenue);
    const sortedHours = Object.values(hours).sort((a, b) => b.revenue - a.revenue);

    return {
      bestDay: sortedDays[0],
      worstDay: sortedDays[sortedDays.length - 1],
      bestHour: sortedHours[0],
      worstHour: sortedHours[sortedHours.length - 1]
    };
  }, [filteredData]);

  return (
    <div className="space-y-8">
      {/* Controls */}
      <div className="bg-card p-6 rounded-xl border border-border shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="flex-1 space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-accent" />
              <span className="text-xs font-bold uppercase tracking-widest text-brand-accent">Analysis Timeframe</span>
            </div>
            <div className="flex items-center gap-3">
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      className="flex-1 bg-bg border-border justify-start font-normal h-12"
                    />
                  }
                >
                  {startDate ? format(startDate, "PPP") : <span>Start Date</span>}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={startDate}
                    onSelect={(date) => date && setStartDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <ArrowRight className="w-4 h-4 text-text-dim/30" />
              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="outline"
                      className="flex-1 bg-bg border-border justify-start font-normal h-12"
                    />
                  }
                >
                  {endDate ? format(endDate, "PPP") : <span>End Date</span>}
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={endDate}
                    onSelect={(date) => date && setEndDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="w-full lg:w-64 space-y-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-text-dim" />
              <span className="text-xs font-bold uppercase tracking-widest text-text-dim">Channel Filter</span>
            </div>
            <Select value={channelFilter} onValueChange={(v: any) => setChannelFilter(v)}>
              <SelectTrigger className="w-full bg-bg border-border h-12 font-bold">
                <SelectValue placeholder="All Channels" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">ALL CHANNELS</SelectItem>
                <SelectItem value="Email">EMAIL ONLY</SelectItem>
                <SelectItem value="SMS">SMS ONLY</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-text-dim">Total Revenue</span>
              <DollarSign className="w-4 h-4 text-brand-accent" />
            </div>
            <div className="text-2xl font-bold font-mono">${kpis.revenue.toLocaleString()}</div>
            <div className="text-[10px] text-text-dim mt-1">From {filteredData.length} campaigns</div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-text-dim">Recipients</span>
              <Users className="w-4 h-4 text-brand-accent" />
            </div>
            <div className="text-2xl font-bold font-mono">{kpis.recipients.toLocaleString()}</div>
            <div className="text-[10px] text-text-dim mt-1">Total reach across channels</div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-text-dim">Conv. Rate</span>
              <TrendingUp className="w-4 h-4 text-positive" />
            </div>
            <div className="text-2xl font-bold font-mono">{kpis.conversionRate.toFixed(2)}%</div>
            <div className="text-[10px] text-text-dim mt-1">Placed Order Rate</div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-text-dim">Avg. Order Value</span>
              <ShoppingCart className="w-4 h-4 text-brand-accent" />
            </div>
            <div className="text-2xl font-bold font-mono">${kpis.aov.toFixed(2)}</div>
            <div className="text-[10px] text-text-dim mt-1">Revenue per order</div>
          </CardContent>
        </Card>
      </div>

      {/* Deliverability Health Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-negative" />
              Health Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-xs text-text-dim">Unsubscribes</span>
                <span className="text-sm font-bold">{deliverabilityStats.unsubs.toLocaleString()} ({deliverabilityStats.unsubRate.toFixed(2)}%)</span>
              </div>
              <div className="w-full h-1.5 bg-bg rounded-full overflow-hidden">
                <div className="h-full bg-negative" style={{ width: `${Math.min(deliverabilityStats.unsubRate * 10, 100)}%` }} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-xs text-text-dim">Spam Complaints</span>
                <span className="text-sm font-bold">{deliverabilityStats.spam.toLocaleString()} ({deliverabilityStats.spamRate.toFixed(2)}%)</span>
              </div>
              <div className="w-full h-1.5 bg-bg rounded-full overflow-hidden">
                <div className="h-full bg-negative" style={{ width: `${Math.min(deliverabilityStats.spamRate * 50, 100)}%` }} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-xs text-text-dim">Bounces</span>
                <span className="text-sm font-bold">{deliverabilityStats.bounces.toLocaleString()} ({deliverabilityStats.bounceRate.toFixed(2)}%)</span>
              </div>
              <div className="w-full h-1.5 bg-bg rounded-full overflow-hidden">
                <div className="h-full bg-negative" style={{ width: `${Math.min(deliverabilityStats.bounceRate * 5, 100)}%` }} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-brand-accent" />
              Deliverability by {deliverabilityGroupBy}
            </CardTitle>
            <Select value={deliverabilityGroupBy} onValueChange={(v: any) => setDeliverabilityGroupBy(v)}>
              <SelectTrigger className="w-32 h-8 text-[10px] font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Date">DATE</SelectItem>
                <SelectItem value="Week">WEEK</SelectItem>
                <SelectItem value="DayOfWeek">DAY</SelectItem>
                <SelectItem value="Hour">HOUR</SelectItem>
                <SelectItem value="Segment">SEGMENT</SelectItem>
                <SelectItem value="Channel">CHANNEL</SelectItem>
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupedDeliverability}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2D3139" />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 9, fill: '#9499A1' }} 
                  axisLine={false} 
                  tickLine={false}
                  interval={deliverabilityGroupBy === 'Date' || deliverabilityGroupBy === 'Hour' ? 'preserveStartEnd' : 0}
                />
                <YAxis tick={{ fontSize: 9, fill: '#9499A1' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1C1F26', border: '1px solid #2D3139', fontSize: '11px' }}
                  formatter={(val: number) => [val.toLocaleString(), 'Count']}
                />
                <Legend iconSize={8} wrapperStyle={{ fontSize: '9px', paddingTop: '10px' }} />
                <Bar dataKey="unsubs" name="Unsubs" fill="#F59E0B" radius={[2, 2, 0, 0]} />
                <Bar dataKey="spam" name="Spam" fill="#EF4444" radius={[2, 2, 0, 0]} />
                <Bar dataKey="bounces" name="Bounces" fill="#6366F1" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Performance Analysis Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand-accent" />
              {performanceMetric} by {performanceGroupBy}
            </CardTitle>
            <div className="flex gap-2">
              <Select value={performanceMetric} onValueChange={(v: any) => setPerformanceMetric(v)}>
                <SelectTrigger className="w-28 h-8 text-[10px] font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Revenue">REVENUE</SelectItem>
                  <SelectItem value="Orders">ORDERS</SelectItem>
                  <SelectItem value="Clicks">CLICKS</SelectItem>
                  <SelectItem value="Opens">OPENS</SelectItem>
                </SelectContent>
              </Select>
              <Select value={performanceGroupBy} onValueChange={(v: any) => setPerformanceGroupBy(v)}>
                <SelectTrigger className="w-28 h-8 text-[10px] font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Date">DATE</SelectItem>
                  <SelectItem value="Week">WEEK</SelectItem>
                  <SelectItem value="DayOfWeek">DAY</SelectItem>
                  <SelectItem value="Hour">HOUR</SelectItem>
                  <SelectItem value="Segment">SEGMENT</SelectItem>
                  <SelectItem value="Channel">CHANNEL</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupedPerformance}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2D3139" />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 9, fill: '#9499A1' }} 
                  axisLine={false} 
                  tickLine={false}
                  interval={performanceGroupBy === 'Date' || performanceGroupBy === 'Hour' ? 'preserveStartEnd' : 0}
                />
                <YAxis tick={{ fontSize: 9, fill: '#9499A1' }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1C1F26', border: '1px solid #2D3139', fontSize: '11px' }}
                  formatter={(val: number) => [performanceMetric === 'Revenue' ? `$${val.toLocaleString()}` : val.toLocaleString(), performanceMetric]}
                />
                <Bar dataKey={performanceMetric} fill="#3E8BFF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
              <Clock className="w-4 h-4 text-brand-accent" />
              Timing Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-bg rounded-lg border border-border/50">
                <div className="text-[9px] font-bold uppercase tracking-widest text-positive mb-1">Best Day</div>
                <div className="text-sm font-bold">{timingAnalysis.bestDay?.name || '-'}</div>
                <div className="text-[10px] text-text-dim">${timingAnalysis.bestDay?.revenue.toLocaleString() || 0}</div>
              </div>
              <div className="p-3 bg-bg rounded-lg border border-border/50">
                <div className="text-[9px] font-bold uppercase tracking-widest text-negative mb-1">Worst Day</div>
                <div className="text-sm font-bold">{timingAnalysis.worstDay?.name || '-'}</div>
                <div className="text-[10px] text-text-dim">${timingAnalysis.worstDay?.revenue.toLocaleString() || 0}</div>
              </div>
              <div className="p-3 bg-bg rounded-lg border border-border/50">
                <div className="text-[9px] font-bold uppercase tracking-widest text-positive mb-1">Best Hour</div>
                <div className="text-sm font-bold">{timingAnalysis.bestHour?.name || '-'}</div>
                <div className="text-[10px] text-text-dim">${timingAnalysis.bestHour?.revenue.toLocaleString() || 0}</div>
              </div>
              <div className="p-3 bg-bg rounded-lg border border-border/50">
                <div className="text-[9px] font-bold uppercase tracking-widest text-negative mb-1">Worst Hour</div>
                <div className="text-sm font-bold">{timingAnalysis.worstHour?.name || '-'}</div>
                <div className="text-[10px] text-text-dim">${timingAnalysis.worstHour?.revenue.toLocaleString() || 0}</div>
              </div>
            </div>
            <div className="pt-4 border-t border-border/50">
              <p className="text-[10px] text-text-dim leading-relaxed">
                Analysis suggests <span className="text-text-main font-bold">{timingAnalysis.bestDay?.name}</span> at <span className="text-text-main font-bold">{timingAnalysis.bestHour?.name}</span> is your peak performance window for revenue generation.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-3 bg-card border-border">
          <CardHeader>
            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
              <Award className="w-4 h-4 text-brand-accent" />
              Top Performance Leaders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-dim border-b border-border pb-2">By Revenue</h4>
                {topPerformers.revenue.map((c, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="truncate max-w-[150px] font-medium">{c['Campaign Name']}</span>
                    <span className="font-bold text-brand-accent">${c.Revenue.toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-dim border-b border-border pb-2">By Conversions</h4>
                {topPerformers.orders.map((c, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="truncate max-w-[150px] font-medium">{c['Campaign Name']}</span>
                    <span className="font-bold text-positive">{c['Unique Placed Order']} Orders</span>
                  </div>
                ))}
              </div>
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-dim border-b border-border pb-2">By Clicks</h4>
                {topPerformers.clicks.map((c, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="truncate max-w-[150px] font-medium">{c['Campaign Name']}</span>
                    <span className="font-bold text-blue-500">{c['Unique Clicks']} Clicks</span>
                  </div>
                ))}
              </div>
              <div className="space-y-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-dim border-b border-border pb-2">By Opens</h4>
                {topPerformers.opens.map((c, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="truncate max-w-[150px] font-medium">{c['Campaign Name']}</span>
                    <span className="font-bold text-purple-500">{c['Unique Opens']} Opens</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Channel Performance Grid */}
      <Card className="bg-card border-border overflow-hidden">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
            <Activity className="w-4 h-4 text-brand-accent" />
            Total Channel Performance
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-bg/50">
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Channel</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Recipients</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Opens</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Clicks</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Orders</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Revenue</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">CR</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">AOV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {channelPerformance.map((ch) => (
                <tr key={ch.name} className="hover:bg-bg/30">
                  <td className="p-4 font-bold">{ch.name}</td>
                  <td className="p-4 font-mono text-xs">{ch.recipients.toLocaleString()}</td>
                  <td className="p-4 font-mono text-xs">{ch.name === 'SMS' ? '-' : ch.opens.toLocaleString()}</td>
                  <td className="p-4 font-mono text-xs">{ch.clicks.toLocaleString()}</td>
                  <td className="p-4 font-mono text-xs">{ch.orders.toLocaleString()}</td>
                  <td className="p-4 font-mono text-xs font-bold text-brand-accent">${ch.revenue.toLocaleString()}</td>
                  <td className="p-4 font-mono text-xs">{ch.cr.toFixed(2)}%</td>
                  <td className="p-4 font-mono text-xs">${ch.aov.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Segment Analysis Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
              <ArrowUp className="w-4 h-4 text-positive" />
              Top Performing Segments
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {segmentPerformance.top.map((s, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-bg/50 rounded-lg border border-border/50">
                <div className="flex flex-col">
                  <span className="text-sm font-bold truncate max-w-[200px]">{s.name}</span>
                  <span className="text-[10px] text-text-dim uppercase tracking-widest">{s.recipients.toLocaleString()} Recipients</span>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-brand-accent">${s.revenue.toLocaleString()}</div>
                  <div className="text-[10px] text-text-dim">{s.orders} Orders</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
              <ArrowDown className="w-4 h-4 text-negative" />
              Least Performing Segments
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {segmentPerformance.bottom.map((s, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-bg/50 rounded-lg border border-border/50">
                <div className="flex flex-col">
                  <span className="text-sm font-bold truncate max-w-[200px]">{s.name}</span>
                  <span className="text-[10px] text-text-dim uppercase tracking-widest">{s.recipients.toLocaleString()} Recipients</span>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-text-dim">${s.revenue.toLocaleString()}</div>
                  <div className="text-[10px] text-text-dim">{s.orders} Orders</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Mock List Growth Section */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
            <Users className="w-4 h-4 text-brand-accent" />
            List Growth & Segment Health (Mock Data)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { name: 'All Customers', size: '45,201', growth: '+2.4%' },
              { name: 'All Engagers', size: '28,150', growth: '+1.8%' },
              { name: 'All VIP', size: '3,402', growth: '+5.1%' },
              { name: 'All Subscribers', size: '52,900', growth: '+3.2%' },
              { name: 'Winback', size: '12,405', growth: '-0.5%' },
              { name: 'Sunset', size: '8,102', growth: '+0.2%' }
            ].map((list) => (
              <div key={list.name} className="p-4 bg-bg rounded-xl border border-border text-center">
                <div className="text-[9px] font-bold uppercase tracking-widest text-text-dim mb-1">{list.name}</div>
                <div className="text-lg font-bold font-mono">{list.size}</div>
                <div className={`text-[10px] font-bold ${list.growth.startsWith('+') ? 'text-positive' : 'text-negative'}`}>
                  {list.growth}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Detailed Table */}
      <Card className="bg-card border-border overflow-hidden">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
            <TableIcon className="w-4 h-4 text-brand-accent" />
            Campaign Performance Breakdown
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-bg/50 border-b border-border">
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Campaign</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Channel</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Recipients</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Open Rate</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Clicks</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">CTR</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Conversions</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Conv. Rate</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">Revenue</th>
                <th className="p-4 text-[10px] font-bold uppercase tracking-widest text-text-dim">AOV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredData.map((campaign, i) => (
                <tr key={i} className="hover:bg-bg/30 transition-colors group">
                  <td className="p-4">
                    <div className="font-bold text-text-main text-sm">{campaign['Campaign Name']}</div>
                    <div className="text-[10px] text-text-dim">{campaign.List} • {campaign['Send Weekday']}</div>
                  </td>
                  <td className="p-4">
                    <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                      campaign.Channel === 'Email' ? 'bg-brand-accent/10 text-brand-accent' : 'bg-blue-500/10 text-blue-500'
                    }`}>
                      {campaign.Channel === 'Email' ? <Mail className="w-3 h-3" /> : <MessageSquare className="w-3 h-3" />}
                      {campaign.Channel}
                    </div>
                  </td>
                  <td className="p-4 font-mono text-sm">{campaign['Total Recipients'].toLocaleString()}</td>
                  <td className="p-4 font-mono text-sm">
                    {campaign.Channel === 'SMS' ? (
                      <span className="text-text-dim/30">n/a</span>
                    ) : (
                      <span className="text-text-main">{typeof campaign['Open Rate'] === 'number' ? campaign['Open Rate'].toFixed(1) + '%' : campaign['Open Rate']}</span>
                    )}
                  </td>
                  <td className="p-4 font-mono text-sm">{campaign['Unique Clicks'].toLocaleString()}</td>
                  <td className="p-4 font-mono text-sm">{campaign['Click Rate'].toFixed(1)}%</td>
                  <td className="p-4 font-mono text-sm">{campaign['Unique Placed Order'].toLocaleString()}</td>
                  <td className="p-4 font-mono text-sm">{campaign['Placed Order Rate'].toFixed(2)}%</td>
                  <td className="p-4 font-mono text-sm font-bold text-brand-accent">${campaign.Revenue.toLocaleString()}</td>
                  <td className="p-4 font-mono text-sm">${(campaign['Unique Placed Order'] > 0 ? campaign.Revenue / campaign['Unique Placed Order'] : 0).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
