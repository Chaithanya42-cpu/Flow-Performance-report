import { AutomationData, CalculatedMetrics, TimeGranularity } from '../types';
import { 
  startOfDay, 
  startOfWeek, 
  startOfMonth, 
  format, 
  parse,
  parseISO,
  isValid,
  getDate
} from 'date-fns';

const dateCache = new Map<string, Date>();
let lastSuccessfulFormat: string | null = null;

export const parseKlaviyoDate = (dateStr: string): Date => {
  if (!dateStr) return new Date(NaN);
  const cleanDate = dateStr.trim();
  
  if (dateCache.has(cleanDate)) {
    return dateCache.get(cleanDate)!;
  }
  
  // Try common formats - prioritize dd-MM-yyyy for non-US exports
  const formats = [
    'dd-MM-yyyy HH:mm',
    'dd-MM-yyyy HH:mm:ss',
    'dd/MM/yyyy HH:mm',
    'dd/MM/yyyy HH:mm:ss',
    'MM-dd-yyyy HH:mm',
    'MM-dd-yyyy HH:mm:ss',
    'MM/dd/yyyy HH:mm',
    'MM/dd/yyyy HH:mm:ss',
    'yyyy-MM-dd HH:mm',
    'yyyy-MM-dd HH:mm:ss',
    'MMM dd, yyyy HH:mm',
    'MMM dd, yyyy',
    'MMM-yy',
    'MM-dd-yyyy',
    'MM/dd/yyyy',
    'dd-MM-yyyy',
    'dd/MM/yyyy',
    'yyyy-MM-dd',
    'yyyy/MM/dd',
  ];

  // Try last successful format first
  if (lastSuccessfulFormat) {
    try {
      const parsed = parse(cleanDate, lastSuccessfulFormat, new Date());
      if (isValid(parsed)) {
        dateCache.set(cleanDate, parsed);
        return parsed;
      }
    } catch (e) {}
  }

  for (const f of formats) {
    if (f === lastSuccessfulFormat) continue;
    try {
      const parsed = parse(cleanDate, f, new Date());
      if (isValid(parsed)) {
        lastSuccessfulFormat = f;
        dateCache.set(cleanDate, parsed);
        return parsed;
      }
    } catch (e) {
      // Continue to next format
    }
  }

  // Fallback to ISO
  try {
    const isoDate = parseISO(cleanDate);
    if (isValid(isoDate)) {
      dateCache.set(cleanDate, isoDate);
      return isoDate;
    }
  } catch (e) {}

  const invalidDate = new Date(NaN);
  dateCache.set(cleanDate, invalidDate);
  return invalidDate;
};

export const calculateMetrics = (data: AutomationData): CalculatedMetrics => {
  return {
    ...data,
    aov: data['Placed Order'] > 0 ? data.Revenue / data['Placed Order'] : 0,
  };
};

export const aggregateData = (
  data: AutomationData[], 
  granularity: TimeGranularity,
  flowFilter?: string,
  startDate?: Date,
  endDate?: Date,
  statusFilter?: string
): CalculatedMetrics[] => {
  const startTs = startDate?.getTime();
  const endTs = endDate?.getTime();

  const filtered = data.filter(d => {
    const flowMatch = !flowFilter || flowFilter === 'all' || d['Flow Name'] === flowFilter;
    const statusMatch = !statusFilter || statusFilter === 'all' || d.Status?.toLowerCase() === statusFilter.toLowerCase();
    const ts = d._timestamp;
    const dateMatch = (!startTs || ts >= startTs) && (!endTs || ts <= endTs);
    return flowMatch && statusMatch && dateMatch;
  });

  const groups: Record<string, any> = {};

  filtered.forEach(d => {
    const date = new Date(d._timestamp);
    let key = '';
    
    switch (granularity) {
      case 'day':
        key = format(startOfDay(date), 'yyyy-MM-dd');
        break;
      case 'week': {
        const dayOfMonth = getDate(date);
        let weekNum = 1;
        if (dayOfMonth <= 7) weekNum = 1;
        else if (dayOfMonth <= 14) weekNum = 2;
        else if (dayOfMonth <= 21) weekNum = 3;
        else weekNum = 4;
        key = `${format(date, 'yyyy-MM')}-W${weekNum}`;
        break;
      }
      case 'month':
        key = format(startOfMonth(date), 'yyyy-MM');
        break;
      case 'year':
        key = format(date, 'yyyy');
        break;
      default:
        key = d.Month;
    }

    if (!groups[key]) {
      groups[key] = {
        Month: key,
        _timestamp: date.getTime(),
        'Flow Name': flowFilter && flowFilter !== 'all' ? flowFilter : 'All Flows',
        Status: 'All',
        Delivered: 0,
        'Unique Opens': 0,
        'Unique Clicks': 0,
        'Placed Order': 0,
        Revenue: 0,
        'Complaint Rate': 0,
        'Unsub Rate': 0,
        'Bounce Rate': 0,
        count: 0
      };
    }

    groups[key].Delivered += d.Delivered;
    groups[key]['Unique Opens'] += d['Unique Opens'];
    groups[key]['Unique Clicks'] += d['Unique Clicks'];
    groups[key]['Placed Order'] += d['Placed Order'];
    groups[key].Revenue += d.Revenue;
    
    // Average these if they are rates
    groups[key]['Complaint Rate'] += d['Complaint Rate'];
    groups[key]['Unsub Rate'] += d['Unsub Rate'];
    groups[key]['Bounce Rate'] += d['Bounce Rate'];
    
    groups[key].count += 1;
  });

  return Object.values(groups)
    .sort((a, b) => a.Month.localeCompare(b.Month))
    .map(g => {
      const delivered = g.Delivered;
      const count = g.count || 1;
      const metrics: AutomationData = {
        Month: g.Month,
        _timestamp: g._timestamp,
        'Flow Name': g['Flow Name'],
        Status: g.Status || 'All',
        Delivered: g.Delivered,
        'Unique Opens': g['Unique Opens'],
        'Open Rate': delivered > 0 ? (g['Unique Opens'] / delivered) * 100 : 0,
        'Unique Clicks': g['Unique Clicks'],
        'Click Rate': delivered > 0 ? (g['Unique Clicks'] / delivered) * 100 : 0,
        'Placed Order': g['Placed Order'],
        'Placed Order Rate': delivered > 0 ? (g['Placed Order'] / delivered) * 100 : 0,
        Revenue: g.Revenue,
        'Unsub Rate': g['Unsub Rate'] / count,
        'Complaint Rate': g['Complaint Rate'] / count,
        'Bounce Rate': g['Bounce Rate'] / count,
      };
      
      return calculateMetrics(metrics);
    });
};

export const calculateGrowth = (
  current: number,
  previous: number
): number => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
};
