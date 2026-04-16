import React, { useState } from 'react';
import Papa from 'papaparse';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AutomationData, CampaignData } from '../types';
import { Upload, Database, GitCompare, Megaphone } from 'lucide-react';
import { parseKlaviyoDate } from '../lib/data-utils';
import { isValid } from 'date-fns';

interface DataInputProps {
  onDataLoaded: (data: AutomationData[]) => void;
  onCampaignDataLoaded: (data: CampaignData[]) => void;
  hasFlows: boolean;
  hasCampaigns: boolean;
  onNavigate: (view: 'dashboard' | 'campaigns') => void;
}

export function DataInput({ onDataLoaded, onCampaignDataLoaded, hasFlows, hasCampaigns, onNavigate }: DataInputProps) {
  const [activeTab, setActiveTab] = useState<'flows' | 'campaigns'>('flows');
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lastProcessed, setLastProcessed] = useState<'flows' | 'campaigns' | null>(null);

  const sanitizeNumber = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val || val === 'n/a') return 0;
    const sanitized = String(val).replace(/[$,%]/g, '');
    const num = Number(sanitized);
    return isNaN(num) ? 0 : num;
  };

  const handleParse = () => {
    setLastProcessed(null);
    try {
      const result = Papa.parse(input, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        transformHeader: (header) => header.trim(),
        delimiter: "", // Auto-detect delimiter
      });

      if (result.errors.length > 0) {
        setError(`Parsing error: ${result.errors[0].message}`);
        return;
      }

      const rawData = result.data as any[];
      if (rawData.length === 0) {
        setError("No data found in the input.");
        return;
      }

      if (activeTab === 'flows') {
        const validatedData: AutomationData[] = rawData.map((row, index) => {
          const required = ['Month', 'Flow Name', 'Delivered', 'Unique Opens', 'Open Rate', 'Unique Clicks', 'Click Rate', 'Placed Order', 'Placed Order Rate', 'Revenue', 'Unsub Rate', 'Complaint Rate', 'Bounce Rate'];
          const rowKeys = Object.keys(row);
          
          for (const field of required) {
            const actualKey = rowKeys.find(k => k.trim().toLowerCase() === field.toLowerCase());
            if (actualKey) {
              row[field] = row[actualKey];
            } else {
              const fallbackMap: Record<string, string[]> = {
                'Month': ['Day', 'Date', 'Period'],
                'Flow Name': ['Flow', 'Flow ID', 'Automation'],
                'Unique Opens': ['Unique Op', 'Unique Open'],
                'Complaint Rate': ['Complaint', 'Complaints'],
                'Placed Order': ['Orders', 'Placed Orders'],
                'Placed Order Rate': ['Order Rate', 'Conversion Rate']
              };
              const fallback = fallbackMap[field]?.find(f => rowKeys.find(k => k.trim().toLowerCase() === f.toLowerCase()));
              if (fallback) {
                const key = rowKeys.find(k => k.trim().toLowerCase() === fallback.toLowerCase())!;
                row[field] = row[key];
              } else {
                throw new Error(`Row ${index + 1} is missing required field: "${field}"`);
              }
            }
          }

          const monthStr = String(row.Month);
          const parsedDate = parseKlaviyoDate(monthStr);

          return {
            Month: monthStr,
            _timestamp: isValid(parsedDate) ? parsedDate.getTime() : 0,
            'Flow Name': String(row['Flow Name']),
            Status: row.Status ? String(row.Status) : undefined,
            Delivered: sanitizeNumber(row.Delivered),
            'Unique Opens': sanitizeNumber(row['Unique Opens']),
            'Open Rate': sanitizeNumber(row['Open Rate']),
            'Unique Clicks': sanitizeNumber(row['Unique Clicks']),
            'Click Rate': sanitizeNumber(row['Click Rate']),
            'Placed Order': sanitizeNumber(row['Placed Order']),
            'Placed Order Rate': sanitizeNumber(row['Placed Order Rate']),
            Revenue: sanitizeNumber(row.Revenue),
            'Unsub Rate': sanitizeNumber(row['Unsub Rate']),
            'Complaint Rate': sanitizeNumber(row['Complaint Rate']),
            'Bounce Rate': sanitizeNumber(row['Bounce Rate']),
          };
        });

        setLastProcessed('flows');
        setError(null);
        onDataLoaded(validatedData);
        setInput('');
      } else {
        // Campaign Data
        const validatedData: CampaignData[] = rawData.map((row, index) => {
          const rowKeys = Object.keys(row);
          
          // Map headers based on user request
          const mapping: Record<string, string[]> = {
            'Campaign Name': ['Campaign', 'Campaign Name'],
            'List': ['List'],
            'Send Time': ['Send Time'],
            'Send Weekday': ['Send Weekday'],
            'Total Recipients': ['Total Recipients', 'Recipients'],
            'Unique Placed Order': ['Unique Placed Order', 'Orders'],
            'Placed Order Rate': ['Placed Order Rate', 'Conversion Rate'],
            'Revenue': ['Revenue'],
            'Unique Opens': ['Unique Opens', 'Unique Op'],
            'Open Rate': ['Open Rate'],
            'Unique Clicks': ['Unique Clicks', 'Unique Cli'],
            'Click Rate': ['Click Rate'],
            'Unsubscribes': ['Unsubscribes'],
            'Spam Complaints': ['Spam Complaints'],
            'Bounces': ['Bounces'],
            'Bounce Rate': ['Bounce Rate']
          };

          const mappedRow: any = {};
          for (const [target, fallbacks] of Object.entries(mapping)) {
            const actualKey = rowKeys.find(k => fallbacks.some(f => f.toLowerCase() === k.trim().toLowerCase()));
            mappedRow[target] = actualKey ? row[actualKey] : 0;
          }

          // Determine Channel: SMS if Unique Opens is n/a
          const uniqueOpensRaw = String(mappedRow['Unique Opens']).toLowerCase();
          const channel: 'Email' | 'SMS' = (uniqueOpensRaw === 'n/a' || uniqueOpensRaw === '0' || !uniqueOpensRaw) ? 'SMS' : 'Email';

          const sendTimeStr = String(mappedRow['Send Time']);
          const parsedDate = parseKlaviyoDate(sendTimeStr);

          return {
            'Campaign Name': String(mappedRow['Campaign Name']),
            _timestamp: isValid(parsedDate) ? parsedDate.getTime() : 0,
            List: String(mappedRow.List),
            'Send Time': String(mappedRow['Send Time']),
            'Send Weekday': String(mappedRow['Send Weekday']),
            'Total Recipients': sanitizeNumber(mappedRow['Total Recipients']),
            'Unique Placed Order': sanitizeNumber(mappedRow['Unique Placed Order']),
            'Placed Order Rate': sanitizeNumber(mappedRow['Placed Order Rate']),
            Revenue: sanitizeNumber(mappedRow.Revenue),
            'Unique Opens': channel === 'SMS' ? 'n/a' : sanitizeNumber(mappedRow['Unique Opens']),
            'Open Rate': channel === 'SMS' ? 'n/a' : sanitizeNumber(mappedRow['Open Rate']),
            'Unique Clicks': sanitizeNumber(mappedRow['Unique Clicks']),
            'Click Rate': sanitizeNumber(mappedRow['Click Rate']),
            'Unsubscribes': sanitizeNumber(mappedRow.Unsubscribes),
            'Spam Complaints': sanitizeNumber(mappedRow['Spam Complaints']),
            'Bounces': sanitizeNumber(mappedRow.Bounces),
            'Bounce Rate': sanitizeNumber(mappedRow['Bounce Rate']),
            Channel: channel
          };
        });

        setLastProcessed('campaigns');
        setError(null);
        onCampaignDataLoaded(validatedData);
        setInput('');
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  const loadSampleData = () => {
    if (activeTab === 'flows') {
      const sample = `Month,Flow Name,Delivered,Unique Opens,Open Rate,Unique Clicks,Click Rate,Placed Order,Placed Order Rate,Revenue,Unsub Rate,Complaint Rate,Bounce Rate
Jan-23,2025_Abandoned Checkout,1200,450,37.5,80,6.6,15,1.25,1500,0.1,0,0.2
Feb-23,2025_Abandoned Checkout,1300,480,36.9,90,6.9,18,1.38,1850,0.1,0,0.3
Mar-23,2025_Abandoned Checkout,1400,520,37.1,100,7.1,22,1.57,2200,0.2,0,0.1`;
      setInput(sample);
    } else {
      const sample = `Campaign Name,List,Send Time,Send Weekday,Total Recipients,Unique Placed Order,Placed Order Rate,Revenue,Unique Opens,Open Rate,Unique Clicks,Click Rate,Unsubscribes,Spam Complaints,Bounces,Bounce Rate
KL_BFCM_SMS,KL_SMS_Sub,2025-11-28 10:00,Friday,10008,39,0.39%,4852.5,n/a,n/a,693,6.98%,272,0,50,0.5%
KL_Pan_Spotlight,KL_Email_Sub,2025-11-25 09:00,Tuesday,8274,5,0.06%,696.9,5207,63.29%,384,4.64%,45,2,12,0.14%`;
      setInput(sample);
    }
  };

  return (
    <Card className="w-full bg-card border-border shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-text-main font-serif italic text-lg">
          <Database className="w-5 h-5 text-brand-accent" />
          Klaviyo Data Injection
        </CardTitle>
        <CardDescription className="text-text-dim text-xs">
          Paste your Klaviyo report data (CSV or Tab-Separated from Excel).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as any); setLastProcessed(null); }} className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-bg border border-border">
            <TabsTrigger value="flows" className="flex items-center gap-2 relative">
              <GitCompare className="w-4 h-4" />
              Flows
              {hasFlows && <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-positive rounded-full" />}
            </TabsTrigger>
            <TabsTrigger value="campaigns" className="flex items-center gap-2 relative">
              <Megaphone className="w-4 h-4" />
              Campaigns
              {hasCampaigns && <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-positive rounded-full" />}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Textarea
          placeholder={activeTab === 'flows' ? "Month,Flow Name,Delivered,Unique Opens..." : "Campaign Name,List,Send Time,Send Weekday..."}
          className="min-h-[250px] font-mono text-[11px] bg-bg border-border text-text-dim focus-visible:ring-brand-accent focus-visible:ring-offset-0"
          value={input}
          onChange={(e) => { setInput(e.target.value); setLastProcessed(null); }}
        />
        
        {error && <p className="text-xs text-negative font-medium bg-negative/10 p-2 rounded border border-negative/20">{error}</p>}
        {lastProcessed && (
          <div className="bg-positive/10 p-4 rounded border border-positive/20 space-y-3">
            <p className="text-xs text-positive font-medium flex items-center gap-2">
              <Upload className="w-3 h-3" />
              ✓ {lastProcessed === 'flows' ? 'Flow' : 'Campaign'} data processed successfully!
            </p>
            <div className="flex gap-2">
              <Button 
                size="sm" 
                className="bg-positive hover:bg-positive/90 text-white text-[10px] h-7"
                onClick={() => onNavigate(lastProcessed === 'flows' ? 'dashboard' : 'campaigns')}
              >
                Go to {lastProcessed === 'flows' ? 'Flows' : 'Campaigns'} Dashboard
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="text-[10px] h-7 border-positive/30 text-positive hover:bg-positive/5"
                onClick={() => setLastProcessed(null)}
              >
                Add More Data
              </Button>
            </div>
          </div>
        )}
        
        <div className="flex flex-col gap-3">
          <Button 
            onClick={handleParse} 
            disabled={!input.trim()}
            className="w-full bg-brand-accent hover:bg-brand-accent/90 text-white font-bold py-6 text-base shadow-lg shadow-brand-accent/20 transition-all active:scale-[0.98]"
          >
            <Upload className="w-5 h-5 mr-2" />
            Process {activeTab === 'flows' ? 'Automations' : 'Campaigns'}
          </Button>
          <div className="flex gap-3">
            <Button variant="outline" onClick={loadSampleData} className="flex-1 border-border text-text-dim hover:text-text-main hover:bg-bg">
              Load Sample
            </Button>
            <Button variant="outline" onClick={() => setInput('')} className="flex-1 border-border text-text-dim hover:text-text-main hover:bg-bg">
              Clear
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
