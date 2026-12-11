import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Search, HelpCircle, Calculator, DollarSign, BarChart3, Calendar, Lightbulb, Award, Shield, Globe } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { SiteHeader, SiteFooter } from '@/components/site/SiteChrome';

interface FAQItem {
  question: string;
  answer: string;
  category: string;
}

const FAQ_DATA: FAQItem[] = [
  // Getting Started
  {
    category: 'Getting Started',
    question: 'What is EcobServe and how does it work?',
    answer: 'EcobServe helps event organisers measure, reduce and report the environmental impact of events. You enter details about the venue, travel, catering and materials; EcobServe calculates carbon, water and waste, ranks the changes that cut emissions most, and produces certificates and reports. On paid plans you can plan and measure events in detail, collect attendee travel through an anonymous survey, and request data from suppliers.'
  },
  {
    category: 'Getting Started',
    question: 'Do I need to create an account to use EcobServe?',
    answer: 'You can try the calculator and read the methodology, guides and FAQ without an account. A free account lets you save your calculation. Certificates, detailed measurement, exports and team features need a paid plan; the Pricing page shows which plan includes what.'
  },
  {
    category: 'Getting Started',
    question: 'What types of events can I calculate?',
    answer: 'Conferences, meetings, exhibitions, festivals, galas, workshops and other in-person, hybrid or virtual events, of any size. The quick calculator covers indoor, outdoor, hybrid and virtual venues; detailed measurement adds country-specific grid electricity, generator fuel, per-mode travel, hotels, freight, waste streams, water and streaming.'
  },
  {
    category: 'Getting Started',
    question: 'How long does it take to calculate my event\'s footprint?',
    answer: 'The quick calculator takes a few minutes: venue, food and drink, travel and materials, with results updating as you type. A detailed measurement takes longer because it uses real data, such as meter readings from the venue and the attendee travel survey.'
  },

  // Carbon Calculator
  {
    category: 'Carbon Calculator',
    question: 'How accurate are the carbon footprint calculations?',
    answer: 'EcobServe produces planning-grade estimates. The free quick estimate uses simplified EcobServe default assumptions. Detailed measurement uses published emission factors (UK DESNZ 2025 conversion factors, Ember/Energy Institute grid data for 212 countries, peer-reviewed food data, IPCC AR6 warming potentials), each listed with its source and version on your report. The grid factor for venue electricity depends on the country you choose, and every detailed result shows a data-quality score and an uncertainty range: results built on metered or invoiced data are more precise than results built on defaults. EcobServe results are not a third-party verification or audit.'
  },
  {
    category: 'Carbon Calculator',
    question: 'What is included in the carbon footprint calculation?',
    answer: 'The quick calculator covers venue energy, food and drink, attendee travel and materials. Detailed measurement covers nine categories in line with the Net Zero Carbon Events methodology: venue energy, travel, accommodation, food and drink, materials and stands, freight, waste, water, and digital streaming. Each line is mapped to GHG Protocol Scope 1, 2 or 3, and categories you have not measured are shown as "not measured" rather than zero.'
  },
  {
    category: 'Carbon Calculator',
    question: 'What is a "good" carbon footprint for my event?',
    answer: 'It depends heavily on travel. The green score compares carbon per attendee with EcobServe reference bands for the event type: Platinum 90–100, Gold 75–89, Silver 60–74, Bronze 0–59. The bands were set by EcobServe for scoring and are not a published industry dataset. Once enough events are measured on the platform, comparisons use the median of EcobServe events of the same type instead (see Benchmarks). For context, isla reports that UK events emit about two tonnes of CO2e per person on average once all travel is included.'
  },
  {
    category: 'Carbon Calculator',
    question: 'Can I calculate virtual or hybrid events?',
    answer: 'Yes. Choose a virtual or hybrid venue in the calculator, and in detailed measurement enter streaming viewer-hours. Research published in Nature Communications (Tao et al., 2021) found that moving a conference fully online cut its carbon footprint by about 94%, and that hybrid formats also reduce it substantially, mainly because travel falls.'
  },
  {
    category: 'Carbon Calculator',
    question: 'What is CO2 equivalent (CO2e)?',
    answer: 'CO2e expresses the warming effect of all greenhouse gases as the amount of CO2 with the same effect over 100 years. Using IPCC AR6 values, 1 kg of fossil methane is about 29.8 kg CO2e and 1 kg of nitrous oxide about 273 kg CO2e. This lets different gases be added into one figure.'
  },

  // Cost & Savings
  {
    category: 'Cost & Savings',
    question: 'How can sustainable events save money?',
    answer: 'Common sources of savings are lower venue energy use, printing less, ordering food closer to actual attendance, plant-forward menus, fewer single-use items and lower waste disposal fees. The size of the saving depends on your event and suppliers. The Cost & Savings Calculator (Planner and above) estimates it for your inputs and shows the assumptions it uses; treat the result as a planning estimate.'
  },
  {
    category: 'Cost & Savings',
    question: 'What are the typical cost savings percentages?',
    answer: 'We do not publish typical percentages, because we have not found a reliable dataset for events. The calculator uses EcobServe planning assumptions, shown next to each result, which you can adjust. Measure and compare your own events to see real savings.'
  },
  {
    category: 'Cost & Savings',
    question: 'What tax incentives are available for sustainable events?',
    answer: 'For South African organisations, EcobServe estimates the Section 12L energy-efficiency allowance (available until 31 December 2030) and the Section 12B renewable energy allowance (100% in year one for solar PV up to 1 MW, otherwise 50/30/20 per the SARS IT39 guide), and shows the avoided carbon cost at the current carbon tax rate (R308 per tonne from 1 January 2026). Deductions are converted to tax saved at the 27% corporate rate. Section 12L requires a SANEDI-registered measurement and verification report, and the carbon tax applies directly only to registered carbon-tax payers. Always confirm with a registered tax practitioner.'
  },
  {
    category: 'Cost & Savings',
    question: 'How do I calculate ROI for sustainability investments?',
    answer: 'The Cost & Savings Calculator estimates direct savings, applicable South African tax incentives, return on investment and payback period for the changes you choose. It shows the inputs and assumptions behind each figure, so you can replace them with supplier quotes.'
  },

  // Impact Dashboard
  {
    category: 'Impact Dashboard',
    question: 'What metrics does the Impact Dashboard track?',
    answer: 'Carbon (total and per attendee), water and waste, the breakdown by category, the green score, a comparison with EcobServe reference bands, the UN SDGs that your event\'s choices relate to, and a ranked list of the changes with the biggest effect. Detailed measurement adds data quality, uncertainty, scopes, waste diversion and plan-versus-actual.'
  },
  {
    category: 'Impact Dashboard',
    question: 'How do I compare my event to benchmarks?',
    answer: 'Your per-attendee result is compared with EcobServe reference bands for the event type. When at least 10 measured events of the same type exist on the platform, the comparison switches to their median, and you also see the share of those events with higher emissions than yours. Only anonymised aggregates are used, and organisations can opt out of contributing.'
  },
  {
    category: 'Impact Dashboard',
    question: 'What are the UN Sustainable Development Goals (SDGs)?',
    answer: 'The 17 SDGs were adopted by UN member states in 2015 as goals for 2030. EcobServe shows which goals your event\'s choices relate to, for example renewable venue energy (SDG 7), plant-based menus and less printed material (SDG 12), and measuring emissions (SDG 13). This is a description of your choices, not an assessment of impact.'
  },
  {
    category: 'Impact Dashboard',
    question: 'Can I export reports?',
    answer: 'On Planner and above, every saved event can produce a PDF certificate and a bid pack PDF. On Impact Leader and Enterprise you can export all events as CSV or Excel, download a client report as a PDF, and download a reporting pack for each event as an Excel workbook: summary, categories, activity data, GHG Protocol scopes, VSME B3, ISO 20121 reporting items, plan versus actual, and every emission factor used with its source.'
  },

  // My Events
  {
    category: 'My Events',
    question: 'How many events can I save?',
    answer: 'Explorer (free) includes one event calculation per month. Planner includes 6 event calculations per year. Impact Leader and Enterprise have no event limit.'
  },
  {
    category: 'My Events',
    question: 'Can I duplicate an event?',
    answer: 'Not yet. You can load a saved event into the calculator, change the details and save it as a new event. In detailed measurement, each saved calculation keeps its inputs, so you can reopen and adjust one.'
  },
  {
    category: 'My Events',
    question: 'How do I track progress across multiple events?',
    answer: 'My Events lists every saved event with its score and footprint, and lets you compare events side by side. In detailed measurement you can compare a plan with the actual result for each event. Exports let you analyse all events together in a spreadsheet.'
  },

  // Recommendations
  {
    category: 'Recommendations',
    question: 'How are sustainable recommendations generated?',
    answer: 'Basic recommendations are rule-based: they come from your inputs and the emission factors, and show the estimated reduction for each change. On Planner and above, AI-assisted recommendations add more tailored suggestions. AI suggestions are labelled as such; check figures against your calculation before using them in reports.'
  },
  {
    category: 'Recommendations',
    question: 'What types of recommendations will I receive?',
    answer: 'Suggestions cover venue energy (for example certified renewable electricity), food and drink (plant-forward menus, ordering to actual attendance), travel (shuttles from transit hubs, rail instead of short flights, a hybrid option), materials (digital instead of print, reusable signage) and waste (separation, composting, food donation).'
  },
  {
    category: 'Recommendations',
    question: 'Can I apply recommendations with one click?',
    answer: 'For many alternatives you can click Apply to update your inputs and see the new result immediately. Others, such as changing a supplier, need you to act outside EcobServe.'
  },
  {
    category: 'Recommendations',
    question: 'How do I know which recommendations to prioritise?',
    answer: 'Recommendations are ranked by the reduction they achieve for your event and also show effort and cost direction. Start with the changes that cut the most emissions for the least effort; for most events that means travel first.'
  },

  // Carbon Offsetting
  {
    category: 'Carbon Offsetting',
    question: 'What is carbon offsetting and should I do it?',
    answer: 'Buying carbon credits funds projects that reduce or remove emissions elsewhere. Reduce your own emissions first. If you buy credits, treat them as a contribution to climate action rather than as cancelling your footprint, choose credits retired on a recognised registry such as Verra or Gold Standard, and report the measured footprint alongside them.'
  },
  {
    category: 'Carbon Offsetting',
    question: 'Can I buy carbon credits through EcobServe?',
    answer: 'Not yet. Credit purchasing will open once each purchase can be paid for and retired on a registry, with the retirement serial shown on your report. Until then, EcobServe does not quote credit prices.'
  },
  {
    category: 'Carbon Offsetting',
    question: 'What certifications can I earn for sustainable events?',
    answer: 'EcobServe does not issue certifications itself. Its measurement reports and ISO 20121 evidence pack provide data that can support your applications for schemes such as ISO 20121 (event sustainability management) and the APEX/ASTM event standards. Certification is always granted by the scheme or an accredited certification body. EcobServe certificates state your measured footprint; they do not certify an event as carbon neutral.'
  },
  {
    category: 'Carbon Offsetting',
    question: 'What can I say publicly with an EcobServe certificate?',
    answer: 'You can say: "This event was measured with EcobServe: X t CO2e, Y kg per attendee", "we cut emissions by Z% against our [year] baseline", and, once credits are retired on a registry, "we contributed to [project] by retiring N verified credits (registry serial …)". Avoid: "carbon neutral", "climate neutral", "net zero event" or "CO2 offset" based on buying credits. From 27 September 2026 these offset-based claims are banned for products and services marketed to EU consumers (Directive (EU) 2024/825), and the SA Advertising Regulatory Board requires environmental claims to be substantiated. Always say whether figures are estimated, planned or measured, and that they are not third-party verified unless they are.'
  },

  // Technical & Data
  {
    category: 'Technical',
    question: 'How is my data stored and protected?',
    answer: 'Data is sent over encrypted connections (TLS). Passwords are stored only as salted bcrypt hashes, two-factor authentication is available, and access is controlled by organisation roles. Each organisation can see only its own data, and security-relevant actions are recorded in an activity log. We do not sell your data. You can download your data or delete your account under Settings, Privacy. EcobServe does not yet hold ISO 27001 or SOC 2 certification and is working towards GDPR and POPIA compliance; see the Privacy Policy and Certifications page.'
  },
  {
    category: 'Technical',
    question: 'Can I integrate EcobServe with other tools?',
    answer: 'Enterprise organisations can create API keys to read and write events, detailed calculations and exports from their own systems. Planner and above can import attendee travel from a CSV export of your ticketing platform, or directly from Eventbrite answers. Other ticketing platforms are not integrated yet, so use the CSV import for those.'
  },
  {
    category: 'Technical',
    question: 'What currencies and units does EcobServe support?',
    answer: 'You can choose from about 60 currencies, with exchange rates refreshed from a public exchange-rate service, and metric, imperial or UK units for distance, weight, volume and temperature. Set your preferences in Settings.'
  },

  // Pricing
  {
    category: 'Pricing',
    question: 'Is EcobServe free to use?',
    answer: 'Explorer is free and includes the calculator with one event calculation per month. Planner costs R499 per month and Impact Leader R1,999 per month; Enterprise is priced on request. See the Pricing page for what each plan includes.'
  },
  {
    category: 'Pricing',
    question: 'What payment methods do you accept?',
    answer: 'Payments are processed by Paystack, which supports cards and other methods depending on your country. EcobServe never sees or stores your card details. Plans are billed monthly, and you can downgrade or cancel from the Pricing page.'
  },

  // Support
  {
    category: 'Support',
    question: 'What support options are available?',
    answer: 'Email support@ecobserve.com or use the Contact page, Monday to Friday, 9:00–17:00 SAST. Paid plans receive priority email support. Enterprise contracts can include dedicated onboarding.'
  },
  {
    category: 'Support',
    question: 'Do you offer training or consulting services?',
    answer: 'Enterprise plans include dedicated onboarding and training. We do not currently offer sustainability consulting or on-site event support.'
  },
  {
    category: 'Support',
    question: 'Where can I learn more about event sustainability?',
    answer: 'The Resource Library has guides on zero-waste events, sustainable catering, green venues and carbon credits, and the Glossary explains common terms. The Methodology page explains exactly how EcobServe calculates results.'
  },
];

const CATEGORIES = [
  { id: 'all', label: 'All Questions', icon: HelpCircle },
  { id: 'Getting Started', label: 'Getting Started', icon: Globe },
  { id: 'Carbon Calculator', label: 'Carbon Calculator', icon: Calculator },
  { id: 'Cost & Savings', label: 'Cost & Savings', icon: DollarSign },
  { id: 'Impact Dashboard', label: 'Impact Dashboard', icon: BarChart3 },
  { id: 'My Events', label: 'My Events', icon: Calendar },
  { id: 'Recommendations', label: 'Recommendations', icon: Lightbulb },
  { id: 'Carbon Offsetting', label: 'Carbon Offsetting', icon: Award },
  { id: 'Technical', label: 'Technical', icon: Shield },
  { id: 'Pricing', label: 'Pricing', icon: DollarSign },
  { id: 'Support', label: 'Support', icon: HelpCircle },
];

const FAQPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const navigate = useNavigate();

  const filteredFAQs = FAQ_DATA.filter(faq => {
    const matchesSearch = searchQuery === '' ||
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || faq.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const toggleItem = (index: number) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedItems(newExpanded);
  };

  const expandAll = () => {
    setExpandedItems(new Set(filteredFAQs.map((_, i) => i)));
  };

  const collapseAll = () => {
    setExpandedItems(new Set());
  };

  return (
    <div className="mk-content-page min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50">
      <SiteHeader />

      {/* Hero Section */}
      <div className="pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl mb-6 shadow-lg shadow-emerald-200">
            <HelpCircle className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
            Frequently Asked Questions
          </h1>
          <p className="text-lg text-gray-600 mb-8">
            Everything you need to know about Eco<span className="italic font-light text-blue-400">b</span>Serve and sustainable event planning
          </p>

          {/* Search Bar */}
          <div className="relative max-w-2xl mx-auto">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search for answers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 rounded-xl border-2 border-gray-200 focus:border-emerald-500 focus:outline-none text-gray-900 placeholder-gray-400 shadow-sm"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar - Categories */}
          <div className="lg:w-64 flex-shrink-0">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sticky top-24">
              <h3 className="font-semibold text-gray-900 mb-3 text-sm uppercase tracking-wide">Categories</h3>
              <div className="space-y-1">
                {CATEGORIES.map((category) => {
                  const Icon = category.icon;
                  const count = category.id === 'all'
                    ? FAQ_DATA.length
                    : FAQ_DATA.filter(faq => faq.category === category.id).length;

                  return (
                    <button
                      key={category.id}
                      onClick={() => setSelectedCategory(category.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                        selectedCategory === category.id
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span className="flex-1 text-left">{category.label}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        selectedCategory === category.id
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* FAQ List */}
          <div className="flex-1">
            {/* Controls */}
            <div className="flex items-center justify-between mb-6">
              <p className="text-sm text-gray-600">
                Showing <span className="font-semibold text-gray-900">{filteredFAQs.length}</span> {filteredFAQs.length === 1 ? 'question' : 'questions'}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={expandAll}
                  className="text-sm text-emerald-600 hover:text-emerald-700 font-medium"
                >
                  Expand All
                </button>
                <span className="text-gray-300">|</span>
                <button
                  onClick={collapseAll}
                  className="text-sm text-emerald-600 hover:text-emerald-700 font-medium"
                >
                  Collapse All
                </button>
              </div>
            </div>

            {/* FAQ Items */}
            {filteredFAQs.length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                <HelpCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No questions found</h3>
                <p className="text-gray-600">Try adjusting your search or category filter</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredFAQs.map((faq, index) => {
                  const isExpanded = expandedItems.has(index);

                  return (
                    <div
                      key={index}
                      className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden transition-all hover:shadow-md"
                    >
                      <button
                        onClick={() => toggleItem(index)}
                        className="w-full flex items-start gap-4 p-6 text-left"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
                              {faq.category}
                            </span>
                          </div>
                          <h3 className="text-lg font-semibold text-gray-900 mb-1">
                            {faq.question}
                          </h3>
                        </div>
                        <div className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                          isExpanded ? 'bg-emerald-100' : 'bg-gray-100'
                        }`}>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-gray-600" />
                          )}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="px-6 pb-6">
                          <div className="pl-0 border-l-4 border-emerald-200 pl-4">
                            <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                              {faq.answer}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Still have questions?
          </h2>
          <p className="text-emerald-50 text-lg mb-8">
            Our team is here to help you create sustainable, impactful events
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => navigate('/')}
              className="px-8 py-3 bg-white text-emerald-600 rounded-xl font-semibold hover:bg-emerald-50 transition-all shadow-lg"
            >
              Start Calculating
            </button>
            <a
              href="mailto:support@ecobserve.com"
              className="px-8 py-3 bg-emerald-700 text-white rounded-xl font-semibold hover:bg-emerald-800 transition-all shadow-lg"
            >
              Contact Support
            </a>
          </div>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
};

export default FAQPage;
