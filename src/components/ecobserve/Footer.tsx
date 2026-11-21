import React from 'react';
import { Twitter, Linkedin, Github, Instagram, Mail, MapPin, ArrowUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import BrandLogo, { getBrandName } from './BrandLogo';

interface FooterProps {
  onNavigate: (section: string) => void;
}

const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const navigate = useNavigate();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="eco-footer bg-gray-900 text-white">
      {/* Main footer */}
      <div className="eco-footer-main max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="eco-footer-grid grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
          {/* Brand */}
          <div className="eco-footer-brand col-span-2 md:col-span-4 lg:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <BrandLogo size="md" variant="white" showMark />
            </div>
            <p className="text-gray-400 text-sm mb-4 leading-relaxed">
              Measure, track and report your event’s footprint. Make every event a more considered one.
            </p>
            <div className="eco-social-links flex gap-3">
              {[
                { icon: Twitter, href: 'https://twitter.com/ecobserve', label: 'Twitter' },
                { icon: Linkedin, href: 'https://linkedin.com/company/ecobserve', label: 'LinkedIn' },
                { icon: Github, href: 'https://github.com/ecobserve', label: 'GitHub' },
                { icon: Instagram, href: 'https://instagram.com/ecobserve', label: 'Instagram' },
              ].map((social) => (
                <button
                  key={social.label}
                  onClick={() => window.open(social.href, '_blank')}
                  className="w-10 h-10 bg-gray-800 rounded-xl flex items-center justify-center hover:bg-emerald-600 transition-colors"
                  aria-label={social.label}
                >
                  <social.icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          {/* Product */}
          <div>
            <h4 className="font-semibold text-white mb-4">Product</h4>
            <ul className="space-y-3">
              {[
                { label: 'Event Footprint', section: 'calculator' },
                { label: 'Impact', section: 'dashboard' },
                { label: 'Recommendations', section: 'alternatives' },
                { label: 'Green Score', section: 'score' },
                { label: 'Event Portfolio', section: 'portfolio' },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    onClick={() => onNavigate(link.section)}
                    className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Resources */}
          <div>
            <h4 className="font-semibold text-white mb-4">Resources</h4>
            <ul className="space-y-3">
              <li>
                <button
                  onClick={() => navigate('/faq')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  FAQs
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/blog')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  Blog
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('portfolio')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  Event Portfolio
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/api-docs')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  API Docs
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/certifications')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  Certifications
                </button>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-semibold text-white mb-4">Company</h4>
            <ul className="space-y-3">
              <li>
                <button
                  onClick={() => navigate('/about')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/careers')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  Careers
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/press')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  Press
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/partners')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  Partners
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/contact')}
                  className="text-gray-400 text-sm hover:text-emerald-400 transition-colors"
                >
                  Contact
                </button>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-semibold text-white mb-4">Contact</h4>
            <ul className="space-y-3">
              <li className="flex items-center gap-2 text-gray-400 text-sm">
                <Mail className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <a href="mailto:info@ecobserve.com" className="hover:text-emerald-400 transition-colors">
                  info@ecobserve.com
                </a>
              </li>
              <li className="flex items-start gap-2 text-gray-400 text-sm">
                <MapPin className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span>Cape Town, South Africa</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-gray-500 text-sm text-center sm:text-left">
              &copy; {new Date().getFullYear()} {getBrandName()}. All rights reserved.
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6">
              <button
                onClick={() => navigate('/privacy')}
                className="text-gray-500 text-xs sm:text-sm hover:text-emerald-400 transition-colors"
              >
                Privacy Policy
              </button>
              <button
                onClick={() => navigate('/terms')}
                className="text-gray-500 text-xs sm:text-sm hover:text-emerald-400 transition-colors"
              >
                Terms of Service
              </button>
              <button
                onClick={() => navigate('/cookies')}
                className="text-gray-500 text-xs sm:text-sm hover:text-emerald-400 transition-colors"
              >
                Cookie Settings
              </button>
              <button
                onClick={scrollToTop}
                className="w-10 h-10 bg-gray-800 rounded-xl flex items-center justify-center hover:bg-emerald-600 transition-colors"
                aria-label="Back to top"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
