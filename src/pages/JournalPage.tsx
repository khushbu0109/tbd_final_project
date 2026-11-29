import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Link2,
  PenSquare,
  Search,
  User,
  X,
} from 'lucide-react';
import { JOURNAL_ARTICLES, resolveJournalImage } from '../data/catalog';
import { api } from '../services/api';
import { ResilientImage } from '../components/ResilientImage';
import { useStore } from '../context/StoreContext';
import { applyPageSeo, getArticleSeo, getStoreRouteSeo } from '../utils/seo';
import type { JournalArticle } from '../types';

function hydrateArticle(article: JournalArticle): JournalArticle {
  return {
    ...article,
    slug: article.slug || article.id,
    image: resolveJournalImage(article.image),
  };
}

function getInitials(name: string): string {
  return (name || 'TBD')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export const JournalPage: React.FC = () => {
  const { showToast, enterAdmin, heroStripMrp } = useStore();
  const [articles, setArticles] = useState<JournalArticle[]>(() =>
    JOURNAL_ARTICLES.map(hydrateArticle)
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('All Articles');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeArticle, setActiveArticle] = useState<JournalArticle | null>(null);
  const [digestEmail, setDigestEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    api
      .getBlogs()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          const hydrated = rows.map(hydrateArticle);
          setArticles(hydrated);
          const slugParam = new URLSearchParams(window.location.search).get('article');
          if (slugParam) {
            const matched = hydrated.find(
              (a) => a.slug === slugParam || a.id === slugParam
            );
            if (matched) setActiveArticle(matched);
          }
        }
      })
      .catch(() => {
        // Keep seeded articles if request fails
      });
  }, []);

  // Sync URL query param & dynamic SEO / BlogPosting JSON-LD when reading an article
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'journal');
    if (activeArticle) {
      const slug = activeArticle.slug || activeArticle.id;
      url.searchParams.set('article', slug);
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      applyPageSeo(getArticleSeo(activeArticle));
    } else {
      url.searchParams.delete('article');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      applyPageSeo(getStoreRouteSeo('journal', heroStripMrp));
    }
  }, [activeArticle, heroStripMrp]);

  // Close article modal on Escape key
  useEffect(() => {
    if (!activeArticle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveArticle(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeArticle]);

  const categories = useMemo(() => {
    const base = ['All Articles', 'Nutrition', 'Fitness & Lifestyle', 'Ingredients', 'Wellness'];
    const set = new Set<string>(base);
    for (const a of articles) {
      if (a.category) set.add(a.category);
    }
    return Array.from(set);
  }, [articles]);

  const featuredArticle = useMemo(
    () => articles.find((a) => a.featured) ?? articles[0],
    [articles]
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pool =
      selectedCategory === 'All Articles' && !q
        ? articles.filter((a) => a.id !== featuredArticle?.id)
        : articles;

    return pool.filter((a) => {
      const catOk = selectedCategory === 'All Articles' || a.category === selectedCategory;
      const qOk =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.keywords || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [selectedCategory, searchQuery, featuredArticle, articles]);

  const handleDigestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!digestEmail.trim() || !digestEmail.includes('@')) return;
    try {
      await api.subscribeNewsletter(digestEmail.trim(), 'Journal Digest');
      setSubscribed(true);
      setDigestEmail('');
      showToast('Subscribed to the Clinical Research Protocol Digest (saved to MySQL)');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription failed');
    }
  };

  const handleCopyArticleLink = (article: JournalArticle) => {
    if (typeof window === 'undefined') return;
    const slug = article.slug || article.id;
    const shareUrl = `${window.location.origin}/?view=journal&article=${encodeURIComponent(slug)}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl);
      showToast('Shareable article link copied to clipboard.');
    }
  };

  const renderArticleBlock = (block: string, idx: number) => {
    const trimmed = block.trim();
    if (trimmed.startsWith('## ')) {
      return (
        <h3
          key={idx}
          className="pt-3 font-display text-xl font-bold text-[#061B3A]"
        >
          {trimmed.replace(/^##\s+/, '')}
        </h3>
      );
    }
    if (trimmed.startsWith('> ')) {
      return (
        <blockquote
          key={idx}
          className="rounded-r-xl border-l-4 border-[#075CA8] bg-[#E9F6FD]/70 px-4 py-3 text-sm font-medium text-[#061B3A]"
        >
          {trimmed.replace(/^>\s+/, '')}
        </blockquote>
      );
    }
    const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0 && lines.every((l) => l.startsWith('- '))) {
      return (
        <ul key={idx} className="list-disc space-y-1.5 pl-5 text-[#2C4058]">
          {lines.map((line, i) => (
            <li key={i}>{line.replace(/^-\s+/, '')}</li>
          ))}
        </ul>
      );
    }
    return <p key={idx}>{trimmed}</p>;
  };

  return (
    <div className="bg-[#F9F9FF] text-[#061B3A]">
      {/* Header */}
      <section className="border-b border-[#D8E2EA] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#008FD3]">
                Clinical Research, Wellness Blog &amp; Formulation Notes
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#061B3A] sm:text-4xl">
                TBD Wellness Journal &amp; Blog
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#465970] sm:text-base">
                Evidence-based essays on bioavailability, adaptogen standardization, circadian biology,
                and sustainable daily energy authored by our formulation scientists.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E9CC0]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search articles & topics..."
                  className="w-full rounded-full border border-[#D8E2EA] bg-[#F9F9FF] py-2 pl-10 pr-4 text-xs text-[#061B3A] placeholder:text-[#7E9CC0] focus:border-[#075CA8] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => enterAdmin('write-article')}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#075CA8]/30 bg-[#E9F6FD] px-4 py-2 text-xs font-semibold text-[#075CA8] transition hover:bg-[#075CA8] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <PenSquare className="h-3.5 w-3.5" />
                <span>Write Article / Journal</span>
              </button>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap gap-2 border-t border-[#E6EEF5] pt-6">
            {categories.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#061B3A] text-white'
                      : 'border border-[#D8E2EA] bg-white text-[#354B66] hover:border-[#075CA8] hover:text-[#061B3A]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Assay Banner */}
      {selectedCategory === 'All Articles' && !searchQuery.trim() && featuredArticle && (
        <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
          <article className="overflow-hidden rounded-2xl border border-[#D8E2EA] bg-white shadow-[0_14px_34px_rgba(6,27,58,0.06)]">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="bg-[#061B3A] lg:col-span-5">
                <ResilientImage
                  src={featuredArticle.image}
                  alt={featuredArticle.title}
                  className="h-full max-h-[440px] min-h-[280px] w-full object-cover"
                />
              </div>
              <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#008FD3]">
                  <span className="font-semibold uppercase tracking-wider">
                    {featuredArticle.digestNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#465970]">{featuredArticle.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#465970]">{featuredArticle.readTime}</span>
                </div>

                <h2 className="mt-3 font-display text-2xl font-bold leading-snug text-[#061B3A] sm:text-3xl">
                  {featuredArticle.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#465970] sm:text-base">
                  {featuredArticle.excerpt}
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6EEF5] pt-5">
                  <div className="flex items-center gap-2.5 text-xs text-[#465970]">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E9F6FD] font-semibold text-[#075CA8]">
                      {getInitials(featuredArticle.author)}
                    </div>
                    <div>
                      <p className="font-semibold text-[#061B3A]">{featuredArticle.author}</p>
                      <p>
                        {featuredArticle.authorRole} · {featuredArticle.date}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveArticle(featuredArticle)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#075CA8] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#004481] cursor-pointer"
                  >
                    <span>Read Full Article</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Articles Grid */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {filteredArticles.length === 0 ? (
          <div className="rounded-2xl border border-[#D8E2EA] bg-white p-12 text-center">
            <p className="font-display text-lg font-bold text-[#061B3A]">
              No matching journal articles found
            </p>
            <p className="mt-1 text-sm text-[#465970]">
              Try clearing your search or switching to All Articles.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All Articles');
                setSearchQuery('');
              }}
              className="mt-4 rounded-full bg-[#075CA8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#004481] cursor-pointer"
            >
              Show All Articles
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredArticles.map((article) => (
              <article
                key={article.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#D8E2EA] bg-white transition hover:border-[#008FD3]/60 hover:shadow-[0_12px_28px_rgba(6,27,58,0.07)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveArticle(article)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#F3F7FB] text-left cursor-pointer"
                >
                  <ResilientImage
                    src={article.image}
                    alt={article.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </button>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6C82]">
                    <span className="font-semibold text-[#075CA8]">{article.digestNumber}</span>
                    <span>·</span>
                    <span>{article.category}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {article.readTime}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveArticle(article)}
                    className="mt-2.5 text-left cursor-pointer"
                  >
                    <h3 className="font-display text-lg font-bold leading-snug text-[#061B3A] group-hover:text-[#075CA8]">
                      {article.title}
                    </h3>
                  </button>
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#465970] line-clamp-3">
                    {article.excerpt}
                  </p>

                  <div className="mt-5 flex items-center justify-between border-t border-[#EDF2F7] pt-4 text-xs">
                    <span className="font-medium text-[#465970]">
                      {article.author} · {article.date}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveArticle(article)}
                      className="inline-flex items-center gap-1 font-semibold text-[#075CA8] hover:text-[#004481] cursor-pointer"
                    >
                      <span>Read</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Research Protocol Digest Subscription */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#061B3A] px-6 py-10 text-white sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-10">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#16B5E6]">
              <BookOpen className="h-4 w-4" />
              <span>Monthly Research Protocol Digest</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              Receive New Clinical Assays &amp; Formulation Briefs
            </h2>
            <p className="mt-2 text-sm text-[#B8CDE4]">
              One concise peer-reviewed breakdown per month from Dr. Rhea Sen and the TBD Wellness
              formulation lab. No promotional noise.
            </p>
          </div>

          <div className="mt-6 w-full max-w-md lg:mt-0">
            {subscribed ? (
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-4 py-3.5 text-sm font-medium text-[#E9F6FD]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#16B5E6]" />
                <span>You are subscribed to the next monthly clinical brief.</span>
              </div>
            ) : (
              <form onSubmit={handleDigestSubmit} className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="email"
                  required
                  value={digestEmail}
                  onChange={(e) => setDigestEmail(e.target.value)}
                  placeholder="Enter your work or personal email"
                  className="flex-1 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-[#9BB5D2] focus:border-[#16B5E6] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#008FD3] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#16B5E6] cursor-pointer"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Article Reader Modal */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#061B3A]/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={activeArticle.title}
          onClick={() => setActiveArticle(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#D8E2EA] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#E6EEF5] bg-white/95 px-6 py-4 backdrop-blur-xs">
              <div className="truncate text-xs font-medium text-[#5A6C82]">
                {activeArticle.digestNumber} · {activeArticle.category} · {activeArticle.readTime}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyArticleLink(activeArticle)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2EA] px-3 py-1.5 text-xs font-semibold text-[#354B66] hover:border-[#075CA8] hover:text-[#075CA8] cursor-pointer"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Copy Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveArticle(null)}
                  aria-label="Close article reader"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#465970] hover:bg-[#F3F7FB] hover:text-[#061B3A] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <div className="overflow-hidden rounded-xl bg-[#F3F7FB]">
                <ResilientImage
                  src={activeArticle.image}
                  alt={activeArticle.title}
                  className="max-h-[420px] w-full object-cover"
                />
              </div>

              <h2 className="mt-6 font-display text-2xl font-bold leading-snug text-[#061B3A] sm:text-3xl">
                {activeArticle.title}
              </h2>

              <div className="mt-4 flex flex-wrap items-center gap-3 border-b border-[#E6EEF5] pb-5 text-xs text-[#465970]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#061B3A]">
                  <User className="h-3.5 w-3.5 text-[#075CA8]" />
                  {activeArticle.author}
                </span>
                <span>·</span>
                <span>{activeArticle.authorRole}</span>
                <span>·</span>
                <span>{activeArticle.date}</span>
                {activeArticle.studyRef && (
                  <>
                    <span>·</span>
                    <span className="font-mono text-[#075CA8]">{activeArticle.studyRef}</span>
                  </>
                )}
              </div>

              <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#2C4058] sm:text-base">
                {activeArticle.body.map((paragraph, idx) => renderArticleBlock(paragraph, idx))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
