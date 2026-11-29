import type { JournalArticle, StoreRoute } from '../types';

export interface SeoConfig {
  title: string;
  description: string;
  keywords?: string;
  image?: string;
  type?: 'website' | 'article' | 'product';
  canonicalPath?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const SITE_NAME = 'TBD Wellness';
const DEFAULT_IMAGE = '/assets/aistudio/WhatsApp_Image_2026-11-28_at_7.31.45_PM_7bbe6ff6.jpeg';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data?: Record<string, unknown> | Array<Record<string, unknown>>) {
  if (typeof document === 'undefined') return;
  const id = 'tbd-dynamic-jsonld';
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!data) {
    script?.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function resolveAbsoluteUrl(pathOrUrl: string): string {
  if (typeof window === 'undefined') return pathOrUrl;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const clean = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${window.location.origin}${clean}`;
}

export function applyPageSeo(config: SeoConfig) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const fullTitle = config.title.trim();
  const description = config.description.trim();
  const canonicalUrl = config.canonicalPath
    ? resolveAbsoluteUrl(config.canonicalPath)
    : `${window.location.origin}${window.location.pathname}${window.location.search}`;
  const ogImage = resolveAbsoluteUrl(config.image || DEFAULT_IMAGE);

  document.title = fullTitle;
  upsertMeta('name', 'description', description);
  if (config.keywords) {
    upsertMeta('name', 'keywords', config.keywords);
  }
  upsertCanonical(canonicalUrl);

  // OpenGraph
  upsertMeta('property', 'og:type', config.type || 'website');
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:title', fullTitle);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImage);

  // Twitter / X
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', fullTitle);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', ogImage);

  if (config.jsonLd) {
    upsertJsonLd(config.jsonLd);
  }
}

export function getStoreRouteSeo(route: StoreRoute, heroPrice = 270): SeoConfig {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  switch (route) {
    case 'products':
      return {
        title: 'Clinical Formulations & Supplements | TBD Wellness',
        description:
          'Browse lab-tested nutraceuticals including COREAA™ Daily Vitality, adaptogens, and cellular nutrition strips with full milligram transparency.',
        keywords:
          'TBD Wellness products, COREAA Daily Vitality, daily multivitamin India, L-Arginine Ashwagandha tablets, Aluminium Foil Strip supplement',
        canonicalPath: '/?view=products',
        type: 'website',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'TBD Wellness Clinical Formulations',
          description:
            'Third-party ISO 17025 lab-verified daily nutraceutical formulations by TBD Wellness.',
          url: `${origin}/?view=products`,
        },
      };
    case 'about':
      return {
        title: 'About TBD Wellness – Clinical Formulation & Lab Assays',
        description:
          'Learn how TBD Wellness engineers COREAA™ with disclosed clinical dosages, ISO 17025 batch COAs, and moisture-sealed Aluminium Foil Strip packaging.',
        keywords:
          'About TBD Wellness, ISO 17025 nutraceutical testing, supplement batch COA, Aluminium Foil Strip tablets, clinical formulation',
        canonicalPath: '/?view=about',
        image: '/assets/aistudio/WhatsApp_Image_2026-11-28_at_7.31.45_PM_7bbe6ff6.jpeg',
        type: 'website',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'About TBD Wellness',
          description:
            'Clinical narrative, formulation standards, and ISO 17025 laboratory assay verification at TBD Wellness.',
          url: `${origin}/?view=about`,
        },
      };
    case 'journal':
      return {
        title: 'TBD Wellness Journal & Blog – Nutrition & Assay Guides',
        description:
          'Read evidence-based essays, ingredient breakdowns, and wellness research articles from the TBD Wellness clinical formulation team.',
        keywords:
          'TBD Wellness blog, nutrition journal, bioavailability science, Ashwagandha research, L-Citrulline Astaxanthin guide, wellness articles',
        canonicalPath: '/?view=journal',
        image: '/assets/aistudio/WhatsApp_Image_2026-11-28_at_7.31.46_PM__1__c7c91796.jpeg',
        type: 'website',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: 'TBD Wellness Journal & Blog',
          description:
            'Evidence-based clinical nutrition essays, ingredient dossiers, and daily vitality research.',
          url: `${origin}/?view=journal`,
          publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
          },
        },
      };
    case 'reviews':
      return {
        title: 'Verified Patient & Customer Reviews | TBD Wellness',
        description:
          'Explore 3,420+ verified reviews for COREAA™ Daily Vitality and TBD Wellness formulations with batch-linked authenticity.',
        keywords:
          'COREAA Daily Vitality reviews, TBD Wellness customer feedback, verified supplement reviews India',
        canonicalPath: '/?view=reviews',
        type: 'website',
      };
    case 'cart':
      return {
        title: 'Shopping Bag & Express Checkout | TBD Wellness',
        description:
          'Review your TBD Wellness cart and complete secure Razorpay checkout with 24-hour cold-chain Pan-India dispatch.',
        canonicalPath: '/?view=cart',
        type: 'website',
      };
    case 'home':
    default:
      return {
        title: 'TBD Wellness – COREAA™ Daily Vitality & Clinical Nutrition',
        description:
          'Shop COREAA™ Daily Vitality by TBD Wellness—11 lab-tested compounds in an Aluminium Foil Strip for sustained daily energy, focus, and immunity.',
        keywords:
          'COREAA Daily Vitality, TBD Wellness, daily vitality tablets, L-Arginine, L-Citrulline, L-Theanine, Ashwagandha, Astaxanthin, Magnesium Bisglycinate, COA verified supplements',
        canonicalPath: '/',
        type: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: SITE_NAME,
            url: origin || '/',
            logo: resolveAbsoluteUrl('/assets/aistudio/WhatsApp_Image_2026-11-28_at_7.31.45_PM_7bbe6ff6.jpeg'),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: 'COREAA™ Daily Vitality (1 × 10 Coated Tablets)',
            description:
              '11-compound daily nutraceutical formula uniting L-Arginine, L-Citrulline, L-Theanine, Taurine, Panax Ginseng, Ashwagandha, Lycopene, Astaxanthin, Zinc, Selenium, and Magnesium Bisglycinate in an Aluminium Foil Strip.',
            brand: { '@type': 'Brand', name: SITE_NAME },
            sku: 'TBD-CR-001',
            image: resolveAbsoluteUrl('/assets/aistudio/WhatsApp_Image_2026-11-28_at_7.31.45_PM_7bbe6ff6.jpeg'),
            offers: {
              '@type': 'Offer',
              priceCurrency: 'INR',
              price: String(heroPrice),
              availability: 'https://schema.org/InStock',
              url: origin || '/',
            },
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: '4.9',
              reviewCount: '3420',
            },
          },
        ],
      };
  }
}

export function getArticleSeo(article: JournalArticle): SeoConfig {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const slug = article.slug || article.id;
  const canonicalPath = `/?view=journal&article=${encodeURIComponent(slug)}`;
  const metaTitle = article.metaTitle?.trim() || `${article.title} | TBD Wellness Journal`;
  const metaDescription = article.metaDescription?.trim() || article.excerpt;

  return {
    title: metaTitle,
    description: metaDescription,
    keywords:
      article.keywords ||
      `${article.category}, TBD Wellness Journal, COREAA Daily Vitality, clinical nutrition, ${article.title}`,
    image: article.image,
    type: 'article',
    canonicalPath,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: article.title,
      description: metaDescription,
      image: resolveAbsoluteUrl(article.image),
      author: {
        '@type': 'Person',
        name: article.author,
        jobTitle: article.authorRole,
      },
      publisher: {
        '@type': 'Organization',
        name: SITE_NAME,
      },
      articleSection: article.category,
      keywords: article.keywords || article.category,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': `${origin}${canonicalPath}`,
      },
    },
  };
}
