import openaiService from './openai.service';
import logger from '../utils/logger';
import { compareWithBenchmarks } from './benchmark.service';
import { query } from '../config/database';

interface IndustryBenchmark {
  industry: string;
  average_carbon_per_attendee: number;
  best_practice_carbon_per_attendee: number;
  your_performance: 'excellent' | 'good' | 'average' | 'needs_improvement';
  percentile: number;
  recommendations: string[];
}

interface SDGAlignment {
  sdg_number: number;
  sdg_name: string;
  alignment_score: number; // 0-100
  relevant_targets: string[];
  how_event_contributes: string;
  improvement_opportunities: string[];
}

interface EcoEvent {
  title: string;
  date: string;
  location: string;
  type: string;
  description: string;
  url: string;
  relevance_score: number;
}

interface FundingOpportunity {
  title: string;
  provider: string;
  amount_range: string;
  deadline: string;
  eligibility: string[];
  focus_areas: string[];
  application_url: string;
  relevance_score: number;
}

interface ResearchReport {
  industry_benchmarks: IndustryBenchmark[];
  sdg_alignments: SDGAlignment[];
  upcoming_events: EcoEvent[];
  funding_opportunities: FundingOpportunity[];
  market_trends: string[];
  best_practices: string[];
  generated_at: string;
}

class AIResearchService {
  /**
   * Generate comprehensive industry research and benchmarking
   */
  async generateIndustryResearch(eventData: {
    industry: string;
    event_type: string;
    attendees: number;
    carbon_footprint: number;
    location: string;
  }): Promise<ResearchReport> {
    logger.info('Generating industry research', { industry: eventData.industry });

    // The model is asked only for qualitative guidance. Benchmarks come from EcobServe data
    // (benchmark.service); the model must not invent events, grants, figures or links.
    const prompt = `
You are a sustainability analyst. Give qualitative guidance for this event.

Event Details:
- Industry: ${eventData.industry}
- Event Type: ${eventData.event_type}
- Attendees: ${eventData.attendees}
- Measured carbon footprint: ${eventData.carbon_footprint} kg CO2e
- Location: ${eventData.location}

Provide:
1. Which UN SDGs the event's sustainability actions relate to, and why (no scores).
2. General trends in sustainable events (no statistics).
3. Practical best practices for this type of event.

Rules: do not invent numbers, percentages, rankings, benchmarks, events, grants, organisations, deadlines or URLs.

Respond with valid JSON:
{
  "sdg_alignments": [{ "sdg_number": number, "sdg_name": "string", "how_event_contributes": "string", "improvement_opportunities": ["string"] }],
  "market_trends": ["string"],
  "best_practices": ["string"]
}
`;

    try {
      const ai = await openaiService.generateJSON<{ sdg_alignments?: any[]; market_trends?: string[]; best_practices?: string[] }>(prompt);

      // Benchmark from real EcobServe data (or the labelled reference band), never from the model.
      const perAttendee = eventData.attendees > 0 ? eventData.carbon_footprint / eventData.attendees : 0;
      const cmp = await compareWithBenchmarks({ eventType: eventData.event_type, attendees: eventData.attendees, carbonPerAttendee: perAttendee });
      const perf = cmp.comparison.carbonPerformance === 'better' ? 'good' : cmp.comparison.carbonPerformance === 'worse' ? 'needs_improvement' : 'average';

      // Funding: only incentives in our database that cite a source.
      const incentives = await query<any>(
        `SELECT name, description, region, eligibility_criteria, source_url FROM tax_incentives
          WHERE is_active = true AND source_url IS NOT NULL ORDER BY name LIMIT 10`
      ).catch(() => []);

      return {
        industry_benchmarks: [{
          industry: eventData.industry,
          average_carbon_per_attendee: cmp.benchmark.typical,
          best_practice_carbon_per_attendee: cmp.benchmark.low,
          your_performance: perf,
          percentile: cmp.comparison.betterThanPctOfEvents as any,
          recommendations: cmp.recommendations,
          basis: cmp.benchmark.basis,
          label: cmp.benchmark.label,
        } as any],
        sdg_alignments: (ai.sdg_alignments || []).map((x: any) => ({ ...x, alignment_score: null, relevant_targets: [] })),
        upcoming_events: [],
        funding_opportunities: incentives.map((i: any) => ({
          title: i.name, provider: i.region?.toUpperCase(), amount_range: '', deadline: '', eligibility: i.eligibility_criteria || [],
          focus_areas: [], application_url: i.source_url, relevance_score: null as any,
        })),
        market_trends: ai.market_trends || [],
        best_practices: ai.best_practices || [],
        generated_at: new Date().toISOString(),
        ai_generated_sections: ['sdg_alignments', 'market_trends', 'best_practices'],
      } as ResearchReport;
    } catch (error: any) {
      logger.error('Industry research generation failed', { error: error.message });
      throw new Error('Failed to generate industry research');
    }
  }

  /**
   * Get UN SDG alignment for an event
   */
  async getSDGAlignment(eventData: {
    description: string;
    carbon_reduction: number;
    sustainability_initiatives: string[];
  }): Promise<SDGAlignment[]> {
    const prompt = `
Analyze how this event aligns with the UN Sustainable Development Goals (SDGs):

Event Description: ${eventData.description}
Carbon Reduction Achieved: ${eventData.carbon_reduction} kg CO2e
Sustainability Initiatives: ${eventData.sustainability_initiatives.join(', ')}

Identify which SDGs this event contributes to and provide detailed alignment analysis.
Focus on SDGs 7 (Clean Energy), 11 (Sustainable Cities), 12 (Responsible Consumption), 13 (Climate Action), and 17 (Partnerships).

Respond with a JSON array of SDG alignments.
`;

    try {
      return await openaiService.generateJSON<SDGAlignment[]>(prompt);
    } catch (error: any) {
      logger.error('SDG alignment generation failed', { error: error.message });
      throw new Error('Failed to generate SDG alignment');
    }
  }
}

export default new AIResearchService();

