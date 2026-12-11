import { ChartNoAxesCombined as LuxuryChartNoAxesCombined, HeartHandshake as LuxuryHeartHandshake, Leaf as LuxuryLeaf } from 'lucide-react';
import React from 'react';
import { Heart, Eye, Users, Globe, Award, Target, Sparkles } from 'lucide-react';
import { SiteHeader, SiteFooter } from '@/components/site/SiteChrome';
import PlatformStats from '@/components/site/PlatformStats';

const About: React.FC = () => {
  return (
    <div className="mk-content-page min-h-screen bg-white">
      <SiteHeader />
      <div className="bg-gradient-to-br from-gray-50 to-emerald-50 pt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-3xl mb-6">
            <Heart className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-5xl font-bold text-gray-900 mb-4">About EcobServe</h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            A platform for measuring, reducing and reporting the environmental impact of events, built in Cape Town
          </p>
        </div>

        {/* Content */}
        <div className="space-y-16">
          {/* Mission */}
          <section className="bg-white rounded-3xl shadow-xl p-8 md:p-12">
            <div className="flex items-center gap-3 mb-6">
              <Target className="w-8 h-8 text-emerald-600" />
              <h2 className="text-3xl font-bold text-gray-900">Our Mission</h2>
            </div>
            <p className="text-lg text-gray-700 leading-relaxed">
              To empower event planners worldwide to measure, reduce, and showcase their environmental impact through innovative technology and authentic care.
            </p>
          </section>

          {/* Our Story */}
          <section className="bg-white rounded-3xl shadow-xl p-8 md:p-12">
            <div className="flex items-center gap-3 mb-6">
              <Sparkles className="w-8 h-8 text-emerald-600" />
              <h2 className="text-3xl font-bold text-gray-900">Our Story</h2>
            </div>
            <div className="space-y-4 text-gray-700 leading-relaxed">
              <p>
                EcobServe was founded in response to the growing need for accessible, accurate sustainability measurement tools in the events industry. We recognized that event planners wanted to make environmentally conscious decisions but lacked the data and tools to do so effectively.
              </p>
              <p>
                Our name combines three powerful concepts:
              </p>
              <ul className="list-disc list-inside ml-4 space-y-2">
                <li><strong>Eco:</strong> Eco-friendly environmental sustainability</li>
                <li><strong>b (observe):</strong> Observability of environmental impact through data and analytics</li>
                <li><strong>Serve:</strong> Service-oriented platform delivering personalized value</li>
              </ul>
            </div>
          </section>

          {/* Our Values */}
          <section className="bg-white rounded-3xl shadow-xl p-8 md:p-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-8 text-center">Our Values</h2>
            <div className="grid md:grid-cols-3 gap-8">
              {/* Authentic Care */}
              <div className="text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-100 rounded-2xl mb-4">
                  <Heart className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">Authentic Care <LuxuryLeaf aria-hidden="true" className="inline-block w-4 h-4 align-middle mr-1.5" /></h3>
                <p className="text-gray-600">
                  We genuinely care about the planet and provide tools that make a real difference. Every feature is designed with environmental impact in mind, not just greenwashing.
                </p>
              </div>

              {/* Observable Impact */}
              <div className="text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-2xl mb-4">
                  <Eye className="w-8 h-8 text-blue-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">Observable Impact <LuxuryChartNoAxesCombined aria-hidden="true" className="inline-block w-4 h-4 align-middle mr-1.5" /></h3>
                <p className="text-gray-600">
                  We believe in transparency and data-driven decision making. Detailed measurement uses published emission factors (UK DESNZ 2025, Ember/Energy Institute grid data), and each report lists every factor and its source. Quick estimates use documented EcobServe assumptions.
                </p>
              </div>

              {/* Personalized Service */}
              <div className="text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-teal-100 rounded-2xl mb-4">
                  <Users className="w-8 h-8 text-teal-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">Personalized Service <LuxuryHeartHandshake aria-hidden="true" className="inline-block w-4 h-4 align-middle mr-1.5" /></h3>
                <p className="text-gray-600">
                  Every event is unique. Our recommendations and flexible platform adapt to your specific needs, event type, and sustainability goals.
                </p>
              </div>
            </div>
          </section>

          {/* Platform figures: live counts from the database, shown once there is enough data */}
          <PlatformStats />

          {/* Team */}
          <section className="bg-white rounded-3xl shadow-xl p-8 md:p-12">
            <div className="flex items-center gap-3 mb-6">
              <Users className="w-8 h-8 text-emerald-600" />
              <h2 className="text-3xl font-bold text-gray-900">Who is behind EcobServe</h2>
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Estelle Kateregga</h3>
              <p className="text-emerald-700 font-medium mb-2">Founder &amp; CEO</p>
              <p className="text-gray-700">
                Estelle founded EcobServe in Cape Town. She brings more than 15 years in events, hospitality and stakeholder engagement,
                and is also the founder of Greenovation Events, a Cape Town sustainable event planning company.
                She is the Information Officer for personal information held by EcobServe; see our <a href="/privacy" className="underline">Privacy Policy</a>.
              </p>
              <p className="text-gray-700 mt-3">
                Questions about the method or the platform: <a href="mailto:info@ecobserve.com" className="underline">info@ecobserve.com</a>.
              </p>
            </div>
          </section>

          {/* Where we are */}
          <section className="bg-white rounded-3xl shadow-xl p-8 md:p-12">
            <div className="flex items-center gap-3 mb-6">
              <Globe className="w-8 h-8 text-emerald-600" />
              <h2 className="text-3xl font-bold text-gray-900">Where we are</h2>
            </div>
            <p className="text-gray-700">
              EcobServe is an early-stage company based at 3 Church Road, Retreat, 7965, Cape Town, South Africa.
              We build for South African and African events first: country grid factors, ZAR pricing and South African tax incentives.
              The platform works for events anywhere.
            </p>
          </section>

          {/* Standards we work with (methods we use; not partnerships or endorsements) */}
          <section className="bg-white rounded-3xl shadow-xl p-8 md:p-12">
            <div className="flex items-center gap-3 mb-6">
              <Award className="w-8 h-8 text-emerald-600" />
              <h2 className="text-3xl font-bold text-gray-900">Standards and methods we use</h2>
            </div>
            <ul className="space-y-2 text-gray-700">
              <li>• GHG Protocol scope definitions for Scope 1, 2 and 3 reporting</li>
              <li>• The Net Zero Carbon Events measurement categories</li>
              <li>• ISO 20121:2024 reporting items in our reporting pack</li>
              <li>• UK DESNZ/DEFRA conversion factors and national grid data for emission factors</li>
            </ul>
            <p className="text-sm text-gray-500 mt-4">
              Using these methods does not mean EcobServe is endorsed by, certified by or partnered with the organisations that publish them.
              We have no formal partnerships yet; see <a href="/partners" className="underline">Partners</a>.
            </p>
          </section>

          {/* Certifications */}
          <section className="bg-white rounded-3xl shadow-xl p-8 md:p-12">
            <div className="flex items-center gap-3 mb-6">
              <Award className="w-8 h-8 text-emerald-600" />
              <h2 className="text-3xl font-bold text-gray-900">Certifications</h2>
            </div>
            <p className="text-gray-700">
              EcobServe does not yet hold any certifications. We are working towards GDPR and POPIA compliance, and plan to pursue
              ISO 27001, SOC 2 and B Corp certification. Current status is on our <a href="/certifications" className="underline">Certifications</a> page.
            </p>
          </section>

          {/* CTA */}
          <section className="bg-gradient-to-r from-emerald-500 to-teal-600 rounded-3xl shadow-xl p-8 md:p-12 text-center text-white">
            <h2 className="text-3xl font-bold mb-4">Join Us in Making Events Sustainable</h2>
            <p className="text-xl mb-8 text-emerald-50">
              Start measuring and reducing your event's environmental impact today
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <a
                href="/register"
                className="px-8 py-4 bg-white text-emerald-600 rounded-xl font-semibold hover:bg-emerald-50 transition-all shadow-lg"
              >
                Start free
              </a>
              <a
                href="/contact"
                className="px-8 py-4 bg-emerald-700 text-white rounded-xl font-semibold hover:bg-emerald-800 transition-all"
              >
                Contact Us
              </a>
            </div>
          </section>
        </div>
      </div>
      </div>
      <SiteFooter />
    </div>
  );
};

export default About;

