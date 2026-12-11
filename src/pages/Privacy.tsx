import React from 'react';
import { Shield, Lock, Eye, Database, Globe, UserCheck, FileText, Mail } from 'lucide-react';
import { SiteHeader, SiteFooter } from '@/components/site/SiteChrome';

const Privacy: React.FC = () => {
  return (
    <div className="mk-content-page min-h-screen bg-white">
      <SiteHeader />
      <div className="bg-gradient-to-br from-gray-50 to-emerald-50 pt-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl mb-6">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Privacy Policy</h1>
          <p className="text-gray-600">Last Updated: December 1, 2026</p>
        </div>

        {/* Content */}
        <div className="bg-white rounded-3xl shadow-xl p-8 md:p-12 space-y-8">
          {/* Introduction */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Introduction</h2>
            <p className="text-gray-700 leading-relaxed">
              At EcobServe, we take your privacy seriously. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our platform. Please read this privacy policy carefully. If you do not agree with the terms of this privacy policy, please do not access the site.
            </p>
          </section>

          {/* Information We Collect */}
          <section>
            <div className="flex items-center gap-3 mb-4">
              <Database className="w-6 h-6 text-emerald-600" />
              <h2 className="text-2xl font-bold text-gray-900">Information We Collect</h2>
            </div>
            
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Personal Information</h3>
                <p className="text-gray-700 leading-relaxed mb-2">
                  We collect information that you provide directly to us, including:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-1 ml-4">
                  <li>Name and contact information (email address, phone number)</li>
                  <li>Account credentials (username, password)</li>
                  <li>Payment information (processed by Paystack; EcobServe never sees or stores card numbers)</li>
                  <li>Event data and sustainability metrics</li>
                  <li>Profile information and preferences</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Automatically Collected Information</h3>
                <p className="text-gray-700 leading-relaxed mb-2">
                  When you access our platform, we automatically collect:
                </p>
                <ul className="list-disc list-inside text-gray-700 space-y-1 ml-4">
                  <li>Device information (IP address, browser type, operating system)</li>
                  <li>Usage data (pages visited, features used, time spent)</li>
                  <li>Cookies and similar tracking technologies</li>
                  <li>Log data and analytics information</li>
                </ul>
              </div>
            </div>
          </section>

          {/* How We Use Your Information */}
          <section>
            <div className="flex items-center gap-3 mb-4">
              <Eye className="w-6 h-6 text-emerald-600" />
              <h2 className="text-2xl font-bold text-gray-900">How We Use Your Information</h2>
            </div>
            
            <p className="text-gray-700 leading-relaxed mb-3">
              We use the information we collect to:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>Provide, maintain, and improve our services</li>
              <li>Process your transactions and manage your account</li>
              <li>Calculate carbon footprints and generate sustainability reports</li>
              <li>Send you technical notices, updates, and support messages</li>
              <li>Respond to your comments, questions, and customer service requests</li>
              <li>Communicate with you about products, services, and events</li>
              <li>Monitor and analyze trends, usage, and activities</li>
              <li>Detect, prevent, and address technical issues and fraud</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          {/* Data Sharing */}
          <section>
            <div className="flex items-center gap-3 mb-4">
              <Globe className="w-6 h-6 text-emerald-600" />
              <h2 className="text-2xl font-bold text-gray-900">Information Sharing and Disclosure</h2>
            </div>
            
            <p className="text-gray-700 leading-relaxed mb-3">
              We may share your information in the following circumstances:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li><strong>Service Providers:</strong> With third-party vendors who perform services on our behalf (Paystack for payments, our cloud hosting provider, our email delivery provider, Sentry for error monitoring, and OpenAI for AI assistant features). Each processes personal information only on our instructions</li>
              <li><strong>Business Transfers:</strong> In connection with any merger, sale of company assets, financing, or acquisition</li>
              <li><strong>Legal Requirements:</strong> When required by law or to protect our rights and safety</li>
              <li><strong>With Your Consent:</strong> When you explicitly agree to share your information</li>
            </ul>
            <p className="text-gray-700 leading-relaxed mt-3">
              We do not sell your personal information to third parties.
            </p>
          </section>

          {/* Data Security */}
          <section>
            <div className="flex items-center gap-3 mb-4">
              <Lock className="w-6 h-6 text-emerald-600" />
              <h2 className="text-2xl font-bold text-gray-900">Data Security</h2>
            </div>
            
            <p className="text-gray-700 leading-relaxed mb-3">
              We implement appropriate technical and organizational measures to protect your personal information:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li>TLS encryption for all data in transit</li>
              <li>Passwords stored only as salted bcrypt hashes</li>
              <li>Optional two-factor authentication</li>
              <li>Role-based access controls and organisation-level data separation</li>
              <li>An audit log of security-relevant actions</li>
              <li>Daily database backups</li>
            </ul>
            <p className="text-gray-700 leading-relaxed mt-3">
              However, no method of transmission over the Internet is 100% secure. While we strive to protect your personal information, we cannot guarantee its absolute security.
            </p>
          </section>

          {/* Your Rights */}
          <section>
            <div className="flex items-center gap-3 mb-4">
              <UserCheck className="w-6 h-6 text-emerald-600" />
              <h2 className="text-2xl font-bold text-gray-900">Your Rights and Choices</h2>
            </div>

            <p className="text-gray-700 leading-relaxed mb-3">
              Depending on your location, you may have the following rights:
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li><strong>Access:</strong> Request access to your personal information</li>
              <li><strong>Correction:</strong> Request correction of inaccurate data</li>
              <li><strong>Deletion:</strong> Request deletion of your personal information</li>
              <li><strong>Portability:</strong> Request a copy of your data in a portable format</li>
              <li><strong>Opt-Out:</strong> Unsubscribe from marketing communications</li>
              <li><strong>Restriction:</strong> Request restriction of processing</li>
              <li><strong>Objection:</strong> Object to certain processing activities</li>
            </ul>
            <p className="text-gray-700 leading-relaxed mt-3">
              To exercise these rights, please contact us at <a href="mailto:privacy@ecobserve.com" className="text-emerald-600 hover:text-emerald-700 font-medium">privacy@ecobserve.com</a>
            </p>
          </section>

          {/* POPIA */}
          <section id="popia">
            <div className="flex items-center gap-3 mb-4">
              <Shield className="w-6 h-6 text-emerald-600" />
              <h2 className="text-2xl font-bold text-gray-900">POPIA (South Africa)</h2>
            </div>
            <p className="text-gray-700 leading-relaxed mb-3">
              EcobServe is based in Cape Town and processes personal information under the Protection of Personal Information Act (POPIA).
              We are working towards full compliance and do not claim certification. This section says what we process, why, and how to exercise your rights.
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
              <li><strong>Information Officer:</strong> Estelle Kateregga, Founder &amp; CEO. Contact: <a href="mailto:privacy@ecobserve.com" className="text-emerald-600 hover:text-emerald-700 font-medium">privacy@ecobserve.com</a></li>
              <li><strong>Account details</strong> (name, email, organisation): to provide the service, under contract. Kept until you delete your account.</li>
              <li><strong>Sign-in security records</strong> (location and device, failed sign-ins): to detect unusual sign-ins, under our legitimate interest in security. Kept for 90 days.</li>
              <li><strong>Product analytics:</strong> to improve the product, only with your consent through the cookie banner. Kept for 2 years.</li>
              <li><strong>Payment records:</strong> for billing and tax, as the law requires. Kept for 5 years. Card details are handled by Paystack and never stored by EcobServe.</li>
              <li><strong>Events, calculations and certificates:</strong> belong to your organisation and are kept for the life of the organisation.</li>
            </ul>
            <p className="text-gray-700 leading-relaxed mt-3">
              <strong>Attendee travel survey.</strong> The survey is anonymous. It asks how a person travelled, the distance, whether the trip was a return trip, car occupancy and hotel nights and country.
              It does not ask for a name or email address, and responses are stored without names, email addresses or IP addresses.
            </p>
            <p className="text-gray-700 leading-relaxed mt-3">
              <strong>Your rights.</strong> You can ask to see, correct or delete personal information we hold about you, object to processing, or withdraw consent, by emailing
              {' '}<a href="mailto:privacy@ecobserve.com" className="text-emerald-600 hover:text-emerald-700 font-medium">privacy@ecobserve.com</a>.
              You can also download your data or delete your account under Settings, Privacy.
            </p>
            <p className="text-gray-700 leading-relaxed mt-3">
              <strong>If something goes wrong.</strong> If personal information is accessed without authority, we will tell the Information Regulator and the people affected, as POPIA requires.
            </p>
            <p className="text-gray-700 leading-relaxed mt-3">
              <strong>Complaints.</strong> You may complain to the Information Regulator of South Africa at{' '}
              <a href="https://inforegulator.org.za/complaints/" className="text-emerald-600 hover:text-emerald-700 font-medium" rel="noopener noreferrer" target="_blank">inforegulator.org.za/complaints</a>
              {' '}or <a href="mailto:enquiries@inforegulator.org.za" className="text-emerald-600 hover:text-emerald-700 font-medium">enquiries@inforegulator.org.za</a>.
              We would like the chance to resolve it first.
            </p>
          </section>

          {/* GDPR & CCPA */}
          <section>
            <div className="flex items-center gap-3 mb-4">
              <FileText className="w-6 h-6 text-emerald-600" />
              <h2 className="text-2xl font-bold text-gray-900">GDPR & CCPA Compliance</h2>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">GDPR (European Users)</h3>
                <p className="text-gray-700 leading-relaxed">
                  If you are located in the European Economic Area (EEA), you have certain data protection rights under the General Data Protection Regulation (GDPR). We process your data based on legitimate interests, contractual necessity, or your consent. You have the right to lodge a complaint with your local data protection authority.
                </p>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">CCPA (California Users)</h3>
                <p className="text-gray-700 leading-relaxed">
                  If you are a California resident, you have specific rights under the California Consumer Privacy Act (CCPA), including the right to know what personal information we collect, the right to delete your information, and the right to opt-out of the sale of your information (note: we do not sell personal information).
                </p>
              </div>
            </div>
          </section>

          {/* Cookies */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Cookies and Tracking</h2>
            <p className="text-gray-700 leading-relaxed mb-3">
              We use cookies and similar tracking technologies to track activity on our platform and store certain information. You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent. However, if you do not accept cookies, you may not be able to use some portions of our service.
            </p>
            <p className="text-gray-700 leading-relaxed">
              For more information, please see our <a href="/cookies" className="text-emerald-600 hover:text-emerald-700 font-medium">Cookie Policy</a>.
            </p>
          </section>

          {/* Data Retention */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Data Retention</h2>
            <p className="text-gray-700 leading-relaxed">
              We keep personal information only as long as we need it. Sign-in location and device records are deleted after 90 days, failed sign-in records after 90 days, security event records after 1 year, product analytics events after 2 years, and the organisation activity log after 7 years. You can download your data or delete your account at any time under Settings → Privacy; deletion takes effect immediately, apart from records we must keep by law (such as payment records for tax purposes). Event results and certificates belong to your organisation and remain verifiable, without being linked to you.
            </p>
          </section>

          {/* International Transfers */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">International Data Transfers</h2>
            <p className="text-gray-700 leading-relaxed">
              Your information may be transferred to and maintained on servers located outside of your state, province, country, or other governmental jurisdiction where data protection laws may differ. Some of our service providers, including Paystack, Sentry and OpenAI, may process personal information outside South Africa.
            </p>
          </section>

          {/* Children's Privacy */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Children's Privacy</h2>
            <p className="text-gray-700 leading-relaxed">
              Our service is not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13. If you are a parent or guardian and believe your child has provided us with personal information, please contact us.
            </p>
          </section>

          {/* Changes to Policy */}
          <section>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Changes to This Privacy Policy</h2>
            <p className="text-gray-700 leading-relaxed">
              We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last Updated" date. You are advised to review this Privacy Policy periodically for any changes. Changes are effective when posted on this page.
            </p>
          </section>

          {/* Contact */}
          <section className="bg-emerald-50 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <Mail className="w-6 h-6 text-emerald-600" />
              <h2 className="text-2xl font-bold text-gray-900">Contact Us</h2>
            </div>
            <p className="text-gray-700 leading-relaxed mb-4">
              If you have any questions about this Privacy Policy, please contact us:
            </p>
            <div className="space-y-2 text-gray-700">
              <p><strong>Email:</strong> <a href="mailto:privacy@ecobserve.com" className="text-emerald-600 hover:text-emerald-700">privacy@ecobserve.com</a></p>
              <p><strong>General Inquiries:</strong> <a href="mailto:info@ecobserve.com" className="text-emerald-600 hover:text-emerald-700">info@ecobserve.com</a></p>
              <p><strong>Address:</strong> 3 Church Road, Retreat, 7965, Cape Town, South Africa</p>
            </div>
          </section>
        </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
};

export default Privacy;
