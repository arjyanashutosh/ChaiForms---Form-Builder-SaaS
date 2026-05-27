export const APP_CONFIG = {
  name: "ChaiForms",
  domain: "chaiforms.com",
  supportEmail: "support@chaiforms.com",
};

export const PRICING_PLANS = [
  {
    id: "free",
    name: "Chai Free",
    description: "Start collecting form submissions instantly",
    price: 0,
    interval: "month",
    features: [
      "Create up to 3 forms",
      "100 monthly submissions",
      "Standard fields",
      "Basic analytics (Views & Submissions)",
      "Public explorer gallery list option",
    ],
    limits: {
      maxForms: 3,
      maxSubmissionsPerMonth: 100,
      customSlug: false,
      apiKeys: false,
    },
  },
  {
    id: "pro",
    name: "Chai Pro",
    description: "For professionals needing unlimited forms and rich data insights",
    price: 19,
    interval: "month",
    features: [
      "Unlimited active forms",
      "10,000 monthly submissions",
      "All bonus field types (dropdowns, ratings, url, files)",
      "Detailed drop-off & completion charts",
      "Password protection & form expiry limits",
      "Custom share links (slugs)",
      "Developer API Access & Keys",
      "CSV submission export",
      "Priority email alerts",
    ],
    limits: {
      maxForms: -1, // Unlimited
      maxSubmissionsPerMonth: 10000,
      customSlug: true,
      apiKeys: true,
    },
  },
];
