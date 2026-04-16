import { GoogleGenerativeAI } from "@google/generative-ai";
import { CalculatedMetrics } from "../types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

export interface ComparisonAnalysis {
  summary: string;
  keyPoints: string[];
  whatNext: string[];
}

export async function analyzeFlowComparison(
  flowName: string,
  baseline: CalculatedMetrics,
  current: CalculatedMetrics
): Promise<ComparisonAnalysis> {
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

  const prompt = `
    You are a Senior CRM Strategy Consultant. Analyze the performance of the Klaviyo flow: "${flowName}".
    
    Baseline Period Data:
    - Delivered: ${baseline.Delivered}
    - Revenue: $${baseline.Revenue.toFixed(2)}
    - Open Rate: ${baseline['Open Rate'].toFixed(2)}%
    - Click Rate: ${baseline['Click Rate'].toFixed(2)}%
    - Placed Order Rate: ${baseline['Placed Order Rate'].toFixed(2)}%
    - AOV: $${baseline.aov.toFixed(2)}

    Current Period Data:
    - Delivered: ${current.Delivered}
    - Unique Opens: ${current['Unique Opens']}
    - Unique Clicks: ${current['Unique Clicks']}
    - Orders: ${current['Placed Order']}
    - Revenue: $${current.Revenue.toFixed(2)}
    - Open Rate: ${current['Open Rate'].toFixed(2)}%
    - Click Rate: ${current['Click Rate'].toFixed(2)}%
    - Conversion Rate: ${current['Placed Order Rate'].toFixed(2)}%
    - AOV: $${current.aov.toFixed(2)}

    Instructions:
    1. Act as a world-class CRM strategist. Be blunt, realistic, and highly actionable.
    2. Compare the two periods. Identify if the change is driven by "Volume" (more/less sends) or "Efficiency" (better/worse rates).
    3. Perform a "Root Cause Diagnosis":
       - If Revenue is down: Is it a Deliverability issue (Open Rate), a Creative/Offer issue (Click Rate), or a Friction/Landing Page issue (Conversion Rate)?
    4. Provide "Ad-hoc Campaign Triggers":
       - If a core flow shows a >10% dip, suggest a specific "Recovery Campaign" (e.g., a 24-hour flash sale, a plain-text founder email, or an SMS blast).
       - If a flow is performing >20% above baseline, suggest a "Scaling Campaign" (e.g., turning the winning creative into a Meta Ad or an SMS broadcast).
    5. Avoid generic advice. Use the specific numbers provided to justify your suggestions.
    6. Format the response as JSON with the following structure:
       {
         "summary": "A 2-3 sentence executive diagnosis.",
         "keyPoints": ["Specific insight 1 with numbers", "Specific insight 2 with numbers", ...],
         "whatNext": ["Immediate action 1", "Immediate action 2", ...]
       }
  `;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    // Extract JSON from the response (in case there's markdown)
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error("Failed to parse AI response");
  } catch (error) {
    console.error("AI Analysis Error:", error);
    return {
      summary: "Unable to generate AI analysis at this time.",
      keyPoints: ["Check data manually for significant dips or spikes."],
      whatNext: ["Review flow content and subject lines."]
    };
  }
}

export async function generateFounderReport(
  comparisons: { flowName: string; baseline: CalculatedMetrics; current: CalculatedMetrics }[]
): Promise<ComparisonAnalysis> {
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

  const summaryData = comparisons.map(c => ({
    name: c.flowName,
    revDelta: c.current.Revenue - c.baseline.Revenue,
    revDeltaPct: c.baseline.Revenue > 0 ? ((c.current.Revenue - c.baseline.Revenue) / c.baseline.Revenue) * 100 : 0
  }));

  const prompt = `
    You are a Senior CRM Strategy Consultant writing a "Founder Report". 
    Analyze the overall performance across multiple flows.
    
    Flow Performance Summary:
    ${JSON.stringify(summaryData, null, 2)}

    Instructions:
    1. Identify the biggest "Wins" and "Leaks".
    2. Provide high-level strategic advice for the founder.
    3. Suggest "Recovery" vs "Scaling" ad-hoc campaigns based on the data.
    4. Format the response as JSON with the following structure:
       {
         "summary": "Executive summary of overall performance.",
         "keyPoints": ["Key insight 1", "Key insight 2", ...],
         "whatNext": ["Strategic action 1", "Strategic action 2", ...]
       }
  `;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error("Failed to parse AI response");
  } catch (error) {
    console.error("Founder Report Error:", error);
    return {
      summary: "Overall performance analysis is currently unavailable.",
      keyPoints: ["Review individual flow comparisons for details."],
      whatNext: ["Focus on flows with the largest revenue dips."]
    };
  }
}
