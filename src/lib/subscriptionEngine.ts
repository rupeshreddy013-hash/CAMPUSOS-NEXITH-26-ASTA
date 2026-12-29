export type PricingTierId = 'trial' | 'starter' | 'standard' | 'enterprise';

export interface PricingTierConfig {
  id: PricingTierId;
  name: string;
  tagline: string;
  monthlyPrice: number; // INR
  annualDiscountPct: number;
  maxStudents: number;
  maxFaculty: number;
  maxCampuses: number;
  aiDailyRequests: number;
  includesPublishedSite: boolean;
  includesFullErp: boolean;
  includesAiDocs: boolean;
  includesAnalytics: boolean;
  includesCustomIntegrations: boolean;
  features: string[];
  highlighted?: boolean;
}

export interface CollegeRequirementInput {
  institutionType: string;
  studentCount: number;
  facultyCount: number;
  departmentCount: number;
  campusCount: number;
  requiredModules: string[];
  aiLevel: 'none' | 'basic' | 'full' | 'advanced';
  monthlyBudget: number;
  existingErp: 'none' | 'spreadsheets' | 'legacy_erp' | 'cloud_erp';
}

export interface PlanRecommendationResult {
  recommendedTier: PricingTierId;
  tier: PricingTierConfig;
  monthlyCost: number;
  annualMonthlyEquivalent: number;
  annualTotal: number;
  costPerStudentMonthly: number;
  reasons: string[];
  budgetNote: string;
  overBudget: boolean;
}

const PLAN_CONFIG_KEY = 'campusos_superadmin_pricing_v1';
const TENANT_SUB_PREFIX = 'campusos_tenant_sub_v1_';

export const DEFAULT_PRICING_TIERS: PricingTierConfig[] = [
  {
    id: 'trial',
    name: 'Free',
    tagline: 'Preview & evaluate CampusOS risk-free.',
    monthlyPrice: 0,
    annualDiscountPct: 0,
    maxStudents: 150,
    maxFaculty: 20,
    maxCampuses: 1,
    aiDailyRequests: 50,
    includesPublishedSite: false,
    includesFullErp: false,
    includesAiDocs: false,
    includesAnalytics: false,
    includesCustomIntegrations: false,
    features: [
      'Website preview & draft studio',
      'Sample ERP & isolated Demo Sandbox',
      'Limited AI Assistant (50 req/day)',
      'Full Firebase security & tenant isolation',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'Digital essentials for growing colleges.',
    monthlyPrice: 999,
    annualDiscountPct: 15,
    maxStudents: 500,
    maxFaculty: 60,
    maxCampuses: 1,
    aiDailyRequests: 150,
    includesPublishedSite: true,
    includesFullErp: false,
    includesAiDocs: false,
    includesAnalytics: false,
    includesCustomIntegrations: false,
    features: [
      'Up to 500 students · 1 campus',
      'Published branded college website',
      'Student, Faculty & Attendance ERP',
      'CSV import & Single CampusOS Login',
      'Basic AI Assistant (150 req/day)',
    ],
  },
  {
    id: 'standard',
    name: 'Professional',
    tagline: 'Complete operating system for modern campuses.',
    monthlyPrice: 2499,
    annualDiscountPct: 15,
    maxStudents: 2000,
    maxFaculty: 200,
    maxCampuses: 2,
    aiDailyRequests: 500,
    includesPublishedSite: true,
    includesFullErp: true,
    includesAiDocs: true,
    includesAnalytics: true,
    includesCustomIntegrations: false,
    highlighted: true,
    features: [
      'Up to 2,000 students · 15 role portals',
      'Complete ERP (Exams, Fees, Library, Hostel, Transport)',
      'AI Assistant & Campus Intelligence analytics',
      'AI Document Studio (PDF & DOCX approvals)',
      '500 AI requests/day + priority onboarding',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'Multi-campus groups & autonomous universities.',
    monthlyPrice: 4999,
    annualDiscountPct: 20,
    maxStudents: 25000,
    maxFaculty: 2500,
    maxCampuses: 25,
    aiDailyRequests: 2000,
    includesPublishedSite: true,
    includesFullErp: true,
    includesAiDocs: true,
    includesAnalytics: true,
    includesCustomIntegrations: true,
    features: [
      '2,000+ students · multiple campuses',
      'Custom integrations & dedicated API quotas',
      'Advanced AI workflows (2,000+ req/day)',
      'Custom SLA, policies & audit exports',
      'Zero-trust college-approved support access',
    ],
  },
];

export function loadPricingTiers(): PricingTierConfig[] {
  try {
    const raw = localStorage.getItem(PLAN_CONFIG_KEY);
    if (!raw) return DEFAULT_PRICING_TIERS;
    const parsed = JSON.parse(raw) as PricingTierConfig[];
    if (Array.isArray(parsed) && parsed.length === 4) return parsed;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PRICING_TIERS;
}

export function savePricingTiers(tiers: PricingTierConfig[]): void {
  try {
    localStorage.setItem(PLAN_CONFIG_KEY, JSON.stringify(tiers));
  } catch {
    // ignore storage errors
  }
}

export function toLegacyFirestorePlan(
  tierId: PricingTierId
): 'trial' | 'standard' | 'enterprise' {
  if (tierId === 'trial') return 'trial';
  if (tierId === 'enterprise') return 'enterprise';
  return 'standard';
}

export function getTierById(
  tierId: PricingTierId | string,
  tiers: PricingTierConfig[] = loadPricingTiers()
): PricingTierConfig {
  const found = tiers.find((t) => t.id === tierId);
  if (found) return found;
  if (tierId === 'free') return tiers[0];
  if (tierId === 'professional') return tiers[2];
  return tiers[0];
}

/**
 * Deterministic requirement-based plan recommender (zero paid AI cost).
 * Always picks the lowest-priced plan capable of meeting stated institutional needs.
 */
export function recommendBestPlan(
  req: CollegeRequirementInput,
  tiers: PricingTierConfig[] = loadPricingTiers()
): PlanRecommendationResult {
  const students = Math.max(1, req.studentCount || 100);
  const campuses = Math.max(1, req.campusCount || 1);
  const advancedModules = req.requiredModules.some((m) =>
    ['exams', 'library', 'hostel', 'transport', 'placements', 'fees', 'finance'].includes(m)
  );
  const wantsFullAi = req.aiLevel === 'full';
  const wantsAdvancedAi = req.aiLevel === 'advanced';

  let picked: PricingTierId = 'trial';
  const reasons: string[] = [];

  if (campuses > 2 || students > 2000 || wantsAdvancedAi) {
    picked = 'enterprise';
    if (campuses > 2) reasons.push(`Supports ${campuses} independent campuses under one group.`);
    if (students > 2000) reasons.push(`Handles ${students.toLocaleString('en-IN')} students above the 2,000 cap.`);
    if (wantsAdvancedAi) reasons.push('Includes advanced AI quotas (2,000+ req/day) & custom integrations.');
  } else if (
    students > 500 ||
    advancedModules ||
    wantsFullAi ||
    req.requiredModules.length > 5 ||
    req.existingErp === 'legacy_erp' ||
    req.existingErp === 'cloud_erp'
  ) {
    picked = 'standard';
    if (students > 500) reasons.push(`Sized for ${students.toLocaleString('en-IN')} students (up to 2,000).`);
    if (advancedModules || req.requiredModules.length > 5) {
      reasons.push('Unlocks all 15 role portals & complete departmental ERP modules.');
    }
    if (wantsFullAi) reasons.push('Includes AI Assistant, analytics & Document Studio (PDF/DOCX).');
    if (req.existingErp === 'legacy_erp' || req.existingErp === 'cloud_erp') {
      reasons.push('Ideal for smooth CSV migration from an existing ERP.');
    }
  } else if (students > 150 || req.monthlyBudget >= 500 || req.requiredModules.length >= 2) {
    picked = 'starter';
    reasons.push(`Lowest-priced plan to publish a live website and manage ${students} students.`);
    reasons.push('Covers attendance, faculty/student directories & single CampusOS Login.');
  } else {
    picked = 'trial';
    reasons.push('Matches preview/evaluation needs at ₹0/month.');
    reasons.push('Security, privacy, authentication & tenant isolation remain 100% active.');
  }

  const tier = getTierById(picked, tiers);
  const annualTotal = Math.round(
    tier.monthlyPrice * 12 * (1 - tier.annualDiscountPct / 100)
  );
  const annualMonthlyEquivalent = Math.round(annualTotal / 12);
  const costPerStudentMonthly =
    tier.monthlyPrice > 0 ? Math.round((tier.monthlyPrice / students) * 100) / 100 : 0;
  const overBudget = req.monthlyBudget > 0 && tier.monthlyPrice > req.monthlyBudget;
  const budgetNote =
    tier.monthlyPrice === 0
      ? 'Zero cost — fits any evaluation budget.'
      : overBudget
        ? `Exceeds stated ₹${req.monthlyBudget.toLocaleString('en-IN')}/mo budget. Consider annual billing (₹${annualMonthlyEquivalent.toLocaleString('en-IN')}/mo) or Starter.`
        : `Fits comfortably within your ₹${req.monthlyBudget.toLocaleString('en-IN')}/mo budget.`;

  return {
    recommendedTier: picked,
    tier,
    monthlyCost: tier.monthlyPrice,
    annualMonthlyEquivalent,
    annualTotal,
    costPerStudentMonthly,
    reasons,
    budgetNote,
    overBudget,
  };
}

export type SimulatedPaymentMethod = 'upi' | 'credit_card' | 'debit_card' | 'net_banking';

export interface SimulatedSubscriptionReceipt {
  transactionId: string;
  idempotencyKey: string;
  receiptNo: string;
  collegeName: string;
  collegeSlug: string;
  tierId: PricingTierId;
  planName: string;
  billingCycle: 'monthly' | 'annual';
  simulatedAmount: number;
  realAmountDeducted: 0;
  method: SimulatedPaymentMethod;
  methodLabel: string;
  methodDetail: string;
  status: 'simulated_paid' | 'free';
  simulationStatusLabel: string;
  enabledModules: string[];
  createdAt: string;
  disclaimer: 'SIMULATED PAYMENT — NOT A REAL TAX INVOICE';
}

export const DEMO_PAYMENTS_LEDGER_KEY = 'campusos_demo_sub_payments_v1';

export function buildDemoPaymentIdempotencyKey(
  collegeSlug: string,
  tierId: PricingTierId,
  billingCycle: 'monthly' | 'annual'
): string {
  const safeSlug = collegeSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '') || 'campus';
  return `${safeSlug}::${tierId}::${billingCycle}`;
}

export function generateDemoTransactionId(collegeSlug: string): string {
  const code = (collegeSlug.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || 'CMP').toUpperCase();
  const stamp = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `DEMO-TXN-${code}-${stamp}-${rand}`;
}

export function getExistingDemoPayment(
  idempotencyKey: string
): SimulatedSubscriptionReceipt | null {
  try {
    const raw = localStorage.getItem(DEMO_PAYMENTS_LEDGER_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, SimulatedSubscriptionReceipt>;
    return map[idempotencyKey] || null;
  } catch {
    return null;
  }
}

export function recordSimulatedSubscriptionPayment(
  receipt: SimulatedSubscriptionReceipt,
  inMemoryMap?: Map<string, SimulatedSubscriptionReceipt>
): { receipt: SimulatedSubscriptionReceipt; duplicatePrevented: boolean } {
  const existingMem = inMemoryMap?.get(receipt.idempotencyKey);
  if (existingMem) return { receipt: existingMem, duplicatePrevented: true };

  const existingStored = getExistingDemoPayment(receipt.idempotencyKey);
  if (existingStored) {
    inMemoryMap?.set(receipt.idempotencyKey, existingStored);
    return { receipt: existingStored, duplicatePrevented: true };
  }

  inMemoryMap?.set(receipt.idempotencyKey, receipt);
  try {
    const raw = localStorage.getItem(DEMO_PAYMENTS_LEDGER_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SimulatedSubscriptionReceipt>) : {};
    map[receipt.idempotencyKey] = receipt;
    localStorage.setItem(DEMO_PAYMENTS_LEDGER_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
  return { receipt, duplicatePrevented: false };
}

export function formatDemoReceiptText(receipt: SimulatedSubscriptionReceipt): string {
  return [
    '====================================================',
    '        SIMULATED PAYMENT — NOT A REAL TAX INVOICE',
    '====================================================',
    'Platform:         CampusOS Digital Campus (Demo Mode)',
    `Receipt No.:      ${receipt.receiptNo}`,
    `Transaction ID:   ${receipt.transactionId}`,
    `Date & Time:      ${new Date(receipt.createdAt).toLocaleString('en-IN')}`,
    '----------------------------------------------------',
    `College Name:     ${receipt.collegeName}`,
    `Campus Slug:      /campus/${receipt.collegeSlug}`,
    `Selected Plan:    ${receipt.planName}`,
    `Billing Cycle:    ${receipt.billingCycle === 'annual' ? 'Annual' : 'Monthly'}`,
    `Payment Method:   ${receipt.methodLabel} (${receipt.methodDetail})`,
    `Simulated Amount: ₹${receipt.simulatedAmount.toLocaleString('en-IN')}`,
    'Real Charge:      ₹0 (Zero real money deducted)',
    `Status:           ${receipt.simulationStatusLabel}`,
    '----------------------------------------------------',
    `Included Demo Modules (${receipt.enabledModules.length}):`,
    receipt.enabledModules.map((m) => `  • ${m}`).join('\n'),
    '----------------------------------------------------',
    'Notice: This receipt is generated inside CampusOS Demo',
    'Mode for hackathon/evaluation preview only. No bank,',
    'card, or UPI transaction occurred. Does NOT activate',
    'a real paid subscription or publish a live college.',
    '====================================================',
  ].join('\n');
}

export interface TenantSubscriptionRecord {
  collegeId: string;
  tierId: PricingTierId;
  billingCycle: 'monthly' | 'annual';
  status: 'active' | 'cancelled' | 'trial';
  renewalDate: string;
  studentLimit: number;
  aiDailyLimit: number;
  isSimulatedDemo?: boolean;
  paymentMethod?: SimulatedPaymentMethod;
  transactionId?: string;
  billingHistory: {
    invoiceNo: string;
    date: string;
    planName: string;
    cycle: 'monthly' | 'annual';
    amount: number;
    status: 'simulated_paid' | 'free';
    transactionId?: string;
    paymentMethod?: string;
  }[];
  updatedAt: string;
}

export function loadTenantSubscription(
  collegeId: string,
  fallbackPlan: string = 'trial'
): TenantSubscriptionRecord {
  try {
    const raw = localStorage.getItem(TENANT_SUB_PREFIX + collegeId);
    if (raw) {
      return JSON.parse(raw) as TenantSubscriptionRecord;
    }
  } catch {
    // fallback cleanly
  }
  const tier = getTierById(fallbackPlan);
  return {
    collegeId,
    tierId: tier.id,
    billingCycle: 'monthly',
    status: tier.id === 'trial' ? 'trial' : 'active',
    renewalDate: new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10),
    studentLimit: tier.maxStudents,
    aiDailyLimit: tier.aiDailyRequests,
    isSimulatedDemo: true,
    billingHistory: [
      {
        invoiceNo: `INV-${collegeId.slice(0, 4).toUpperCase()}-2026-001`,
        date: new Date().toISOString().slice(0, 10),
        planName: tier.name,
        cycle: 'monthly',
        amount: tier.monthlyPrice,
        status: tier.monthlyPrice === 0 ? 'free' : 'simulated_paid',
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function saveTenantSubscription(record: TenantSubscriptionRecord): void {
  try {
    localStorage.setItem(TENANT_SUB_PREFIX + record.collegeId, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}
