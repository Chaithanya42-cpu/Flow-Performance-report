export interface AutomationData {
  Month: string;
  _timestamp: number;
  'Flow Name': string;
  Status?: string;
  Delivered: number;
  'Unique Opens': number;
  'Open Rate': number;
  'Unique Clicks': number;
  'Click Rate': number;
  'Placed Order': number;
  'Placed Order Rate': number;
  Revenue: number;
  'Unsub Rate': number;
  'Complaint Rate': number;
  'Bounce Rate': number;
}

export interface CampaignData {
  'Campaign Name': string;
  _timestamp: number;
  List: string;
  'Send Time': string;
  'Send Weekday': string;
  'Total Recipients': number;
  'Unique Placed Order': number;
  'Placed Order Rate': number;
  Revenue: number;
  'Unique Opens': number | string; // Can be n/a
  'Open Rate': number | string;   // Can be n/a
  'Unique Clicks': number;
  'Click Rate': number;
  'Unsubscribes': number;
  'Spam Complaints': number;
  'Bounces': number;
  'Bounce Rate': number;
  Channel: 'Email' | 'SMS';
}

export interface CalculatedMetrics extends AutomationData {
  aov: number; // Revenue / Placed Order
}

export type TimeGranularity = 'day' | 'week' | 'month' | 'quarter' | 'year';
