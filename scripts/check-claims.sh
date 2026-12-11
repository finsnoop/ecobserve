#!/usr/bin/env bash
# Fails if user-facing code reintroduces claims that EcobServe cannot evidence (production plan OPS-02).
# Allowed contexts (glossary, claims guidance) are excluded explicitly below.
set -u
cd "$(dirname "$0")/.."

FILES=$(git ls-files 'src/**/*.ts' 'src/**/*.tsx' 'index.html' 'backend/src/**/*.ts' | grep -vE '^src/components/ui/|\.test\.ts$')
fail=0

check() {
  local pattern="$1" reason="$2" exclude="${3:-^$}"
  local hits
  hits=$(grep -nEi "$pattern" $FILES 2>/dev/null | grep -vE "$exclude" || true)
  if [ -n "$hits" ]; then
    echo "✗ $reason"
    echo "$hits" | head -20
    fail=1
  fi
}

check 'ISO 27001 (certified|information security<\/li>)|SOC ?2 Type II (compliance|certified)|✓ (ISO|SOC|GDPR)' 'Security certifications that are not held'
check 'GDPR (and POPIA )?compliant|POPIA compliant' '"Compliant" claims (we are working towards compliance)' 'not|working towards|Working towards'
check '99\.9' 'Uptime percentage without monitoring evidence'
check 'end-to-end encryption|AES-256|quarterly penetration|regular third-party audits|third-party audited' 'Security claims we cannot evidence (no pen test or audit yet)' 'check-claims|sso\.service'
check 'Every figure traces back|Prove your events are sustainable' 'Overclaims that contradict the quick-estimate methodology'
check 'GPT-powered|\(GPT\)|competitors\b' 'Vendor name or competitor-benchmark wording' 'Glossary\.tsx|FAQ\.tsx|ai-research|chatbot|Chatbot|AIAssistant|ai-recommendation|openai'
check 'Start Free Demo' 'Inconsistent CTA label (use "Start free")'
check '555\) 123|\+1555' 'Placeholder phone number'
check 'carbon[- ]neutral|climate[- ]neutral|net[- ]zero event' 'Neutrality claims' 'Glossary\.tsx|FAQ\.tsx|Avoid|never|not |do not|Never|No more|EcobServe badge|neutral or certif|no "carbon|carbon-neutral\x27|preAssessmentData|VenueSustainability|badge_type|claims'
check 'Event Industry Council|IMEX, MPI|MPI \(2024\)' 'Benchmark attribution with no published source'
check 'industry average' 'Industry-average wording (use "EcobServe reference band")'
check 'leave no trace' 'Zero-impact tagline'
check 'trees? planted|planting [0-9{]' 'Tree equivalences without a source'
check '\$29|\$99|\$290' 'Prices that contradict the ZAR pricing'
check 'Top [0-9]+% of|percentile ranking|thousands of similar events' 'Rankings not computed from real data'
check 'INDUSTRY_BENCHMARKS|CARBON_CREDIT_PRICE|Market Prices 20' 'Unsourced benchmark or credit price tables' 'ai-research\.service'
check 'Math\.random\(\)' 'Insecure randomness in user-facing code' 'sidebar\.tsx|eventbrite\.service|carbon-offset\.service'

if [ "$fail" -ne 0 ]; then
  echo
  echo "Unsupported claims found. Remove them, or add evidence and update scripts/check-claims.sh."
  exit 1
fi
echo "✓ No unsupported claims found"
