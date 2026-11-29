import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Heading2,
  Image as ImageIcon,
  List,
  PenSquare,
  Plus,
  Quote,
  Search,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../../services/api';
import { useStore } from '../../context/StoreContext';
import { JOURNAL_COVER_PRESETS, resolveJournalImage } from '../../data/catalog';
import { ResilientImage } from '../../components/ResilientImage';
import type { JournalArticle } from '../../types';

interface AdminJournalBlogPageProps {
  initialMode?: 'list' | 'editor';
}

interface BlogCategoryRow {
  id: number;
  name: string;
  slug: string;
  description?: string;
}

interface EditorFormState {
  id: string | null;
  title: string;
  slug: string;
  digestNumber: string;
  category: string;
  author: string;
  authorRole: string;
  date: string;
  readTime: string;
  studyRef: string;
  image: string;
  excerpt: string;
  bodyText: string;
  featured: boolean;
  status: 'Published' | 'Draft';
  metaTitle: string;
  metaDescription: string;
  keywords: string;
}

const DEFAULT_CATEGORIES = [
  'Nutrition',
  'Fitness & Lifestyle',
  'Ingredients',
  'Wellness',
  'Healthy Habits',
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function estimateReadTime(text: string): string {
  const words = text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const mins = Math.max(2, Math.ceil(words / 180));
  return `${mins} min read`;
}

function createEmptyForm(defaultAuthor = 'Dr. Rhea Sen'): EditorFormState {
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  return {
    id: null,
    title: '',
    slug: '',
    digestNumber: `Journal #${String(Math.floor(10 + Math.random() * 89))}`,
    category: 'Wellness',
    author: defaultAuthor,
    authorRole: 'Formulation Scientist · TBD Wellness',
    date: todayLabel,
    readTime: '5 min read',
    studyRef: '',
    image: JOURNAL_COVER_PRESETS[0].url,
    excerpt: '',
    bodyText: '',
    featured: false,
    status: 'Published',
    metaTitle: '',
    metaDescription: '',
    keywords: '',
  };
}

function articleToForm(article: JournalArticle): EditorFormState {
  return {
    id: article.id,
    title: article.title,
    slug: article.slug || article.id,
    digestNumber: article.digestNumber || 'Journal Entry',
    category: article.category || 'Wellness',
    author: article.author || 'Dr. Rhea Sen',
    authorRole: article.authorRole || 'Clinical Researcher',
    date: article.date || '',
    readTime: article.readTime || '5 min read',
    studyRef: article.studyRef || '',
    image: resolveJournalImage(article.image),
    excerpt: article.excerpt || '',
    bodyText: Array.isArray(article.body) ? article.body.join('\n\n') : '',
    featured: Boolean(article.featured),
    status: article.status === 'Draft' ? 'Draft' : 'Published',
    metaTitle: article.metaTitle || '',
    metaDescription: article.metaDescription || '',
    keywords: article.keywords || '',
  };
}

export const AdminJournalBlogPage: React.FC<AdminJournalBlogPageProps> = ({
  initialMode = 'list',
}) => {
  const { showToast, adminProfile, setStoreRoute } = useStore();
  const [viewMode, setViewMode] = useState<'list' | 'editor'>(initialMode);
  const [articles, setArticles] = useState<JournalArticle[]>([]);
  const [categories, setCategories] = useState<BlogCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // List filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  // Editor state
  const [form, setForm] = useState<EditorFormState>(() =>
    createEmptyForm(adminProfile?.fullName || 'Dr. Rhea Sen')
  );
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');

  useEffect(() => {
    setViewMode(initialMode);
    if (initialMode === 'editor' && !form.id) {
      setForm(createEmptyForm(adminProfile?.fullName || 'Dr. Rhea Sen'));
      setSlugManuallyEdited(false);
      setEditorTab('write');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [blogRows, catRows] = await Promise.all([
        api.getAdminBlogs(),
        api.getBlogCategories().catch(() => []),
      ]);
      setArticles(Array.isArray(blogRows) ? blogRows : []);
      setCategories(
        Array.isArray(catRows)
          ? catRows.map((c) => ({
              id: Number(c.id),
              name: String(c.name || ''),
              slug: String(c.slug || ''),
              description: c.description ? String(c.description) : undefined,
            }))
          : []
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load journal posts');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const c of categories) {
      if (c.name) set.add(c.name);
    }
    for (const a of articles) {
      if (a.category) set.add(a.category);
    }
    return Array.from(set);
  }, [categories, articles]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((a) => {
      const matchCat = filterCategory === 'All' || a.category === filterCategory;
      const matchQ =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q) ||
        (a.keywords || '').toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [articles, searchQuery, filterCategory]);

  const stats = useMemo(() => {
    const published = articles.filter((a) => a.status !== 'Draft').length;
    const drafts = articles.filter((a) => a.status === 'Draft').length;
    const seoOptimized = articles.filter((a) => Boolean(a.metaTitle || a.metaDescription)).length;
    return { total: articles.length, published, drafts, seoOptimized };
  }, [articles]);

  const openNewEditor = () => {
    setForm(createEmptyForm(adminProfile?.fullName || 'Dr. Rhea Sen'));
    setSlugManuallyEdited(false);
    setEditorTab('write');
    setViewMode('editor');
  };

  const openEditEditor = (article: JournalArticle) => {
    setForm(articleToForm(article));
    setSlugManuallyEdited(true);
    setEditorTab('write');
    setViewMode('editor');
  };

  const handleTitleChange = (title: string) => {
    setForm((prev) => ({
      ...prev,
      title,
      slug: slugManuallyEdited ? prev.slug : slugify(title),
    }));
  };

  const handleBodyChange = (bodyText: string) => {
    setForm((prev) => ({
      ...prev,
      bodyText,
      readTime: estimateReadTime(bodyText),
    }));
  };

  const insertSnippet = (snippet: string) => {
    setForm((prev) => {
      const prefix = prev.bodyText.trim().length > 0 ? '\n\n' : '';
      const next = `${prev.bodyText}${prefix}${snippet}`;
      return {
        ...prev,
        bodyText: next,
        readTime: estimateReadTime(next),
      };
    });
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxWidth = 1200;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        setForm((prev) => ({ ...prev, image: dataUrl }));
        showToast('Cover image uploaded and optimized for fast SEO page load.');
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveArticle = async (targetStatus: 'Published' | 'Draft') => {
    if (!form.title.trim()) {
      showToast('Please enter an article or journal title.');
      return;
    }
    const paragraphs = form.bodyText
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (!paragraphs.length && !form.excerpt.trim()) {
      showToast('Please write article content or a summary excerpt before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        slug: slugify(form.slug || form.title),
        digestNumber: form.digestNumber.trim() || 'Journal Entry',
        category: form.category.trim() || 'Wellness',
        author: form.author.trim() || 'Dr. Rhea Sen',
        authorRole: form.authorRole.trim() || 'Clinical Researcher',
        date:
          form.date.trim() ||
          new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        readTime: form.readTime.trim() || estimateReadTime(form.bodyText),
        studyRef: form.studyRef.trim(),
        image: form.image.trim() || JOURNAL_COVER_PRESETS[0].url,
        excerpt: form.excerpt.trim() || paragraphs[0]?.replace(/^#+\s*/, '') || form.title.trim(),
        body: paragraphs.length ? paragraphs : [form.excerpt.trim()],
        featured: form.featured,
        status: targetStatus,
        metaTitle: form.metaTitle.trim(),
        metaDescription: form.metaDescription.trim(),
        keywords: form.keywords.trim(),
      };

      if (form.id) {
        await api.updateBlog(form.id, payload);
        showToast(
          targetStatus === 'Published'
            ? 'Article updated and live on TBD Wellness Journal.'
            : 'Draft updated in MySQL.'
        );
      } else {
        await api.createBlog(payload);
        showToast(
          targetStatus === 'Published'
            ? 'New article published live to TBD Wellness Journal!'
            : 'Article saved as draft in MySQL.'
        );
      }

      await loadData();
      setViewMode('list');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save article');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (article: JournalArticle) => {
    try {
      await api.deleteBlog(article.id);
      setArticles((prev) => prev.filter((a) => a.id !== article.id));
      showToast(`Deleted "${article.title}"`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleToggleFeatured = async (article: JournalArticle) => {
    try {
      await api.updateBlog(article.id, { featured: !article.featured });
      await loadData();
      showToast(
        article.featured
          ? 'Removed from featured banner.'
          : `"${article.title}" set as Featured Journal Banner.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update featured state');
    }
  };

  const handleToggleStatus = async (article: JournalArticle) => {
    const nextStatus = article.status === 'Draft' ? 'Published' : 'Draft';
    try {
      await api.updateBlog(article.id, { status: nextStatus });
      await loadData();
      showToast(`Article marked as ${nextStatus}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update status');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCategoryName.trim();
    if (!name) return;
    setAddingCategory(true);
    try {
      await api.createBlogCategory({ name });
      setNewCategoryName('');
      await loadData();
      showToast(`Added blog category "${name}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add category');
    } finally {
      setAddingCategory(false);
    }
  };

  const previewTitle = (form.metaTitle.trim() || form.title.trim() || 'Article Title') +
    (form.metaTitle.trim() ? '' : ' | TBD Wellness Journal');
  const previewDesc =
    form.metaDescription.trim() ||
    form.excerpt.trim() ||
    'Write a clear 120–160 character SEO meta description to boost organic search click-through rate.';
  const titleLen = (form.metaTitle.trim() || form.title.trim()).length;
  const descLen = (form.metaDescription.trim() || form.excerpt.trim()).length;

  // =========================================================================
  // EDITOR VIEW (WRITE / EDIT JOURNAL & BLOG ARTICLE)
  // =========================================================================
  if (viewMode === 'editor') {
    const previewBlocks = form.bodyText
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);

    return (
      <div className="space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D8E2EA] bg-white p-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8E2EA] text-[#354B66] hover:bg-[#F3F7FB] cursor-pointer"
              aria-label="Back to articles list"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-display text-lg font-bold text-[#061B3A]">
                {form.id ? 'Edit Journal / Blog Article' : 'Write New Journal / Blog Article'}
              </h2>
              <p className="text-xs text-[#5A6C82]">
                Publishes directly to the TBD Wellness Journal &amp; Blog storefront with Schema.org SEO
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveArticle('Draft')}
              className="rounded-xl border border-[#D8E2EA] bg-white px-4 py-2 text-xs font-semibold text-[#354B66] hover:border-[#075CA8] hover:text-[#075CA8] disabled:opacity-60 cursor-pointer"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveArticle('Published')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#075CA8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#004481] disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{saving ? 'Saving...' : form.id ? 'Update & Publish' : 'Publish to Website'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left 8 Columns: Article Writing Canvas */}
          <div className="space-y-6 xl:col-span-8">
            <div className="rounded-2xl border border-[#D8E2EA] bg-white p-6 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label className="mb-1.5 block text-xs font-semibold text-[#354B66]">
                    Article / Journal Title *
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g., How Magnesium Bisglycinate & Ashwagandha Support Calm Daily Focus"
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-4 py-2.5 text-sm font-medium text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1.5 block text-xs font-semibold text-[#354B66]">
                    Issue / Digest Tag
                  </label>
                  <input
                    type="text"
                    value={form.digestNumber}
                    onChange={(e) => setForm((p) => ({ ...p, digestNumber: e.target.value }))}
                    placeholder="Journal #04 or Clinical Guide"
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3.5 py-2.5 font-mono text-xs text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#354B66]">
                    SEO URL Slug
                  </label>
                  <div className="flex items-center rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3">
                    <span className="font-mono text-[11px] text-[#7E9CC0]">?view=journal&amp;article=</span>
                    <input
                      type="text"
                      value={form.slug}
                      onChange={(e) => {
                        setSlugManuallyEdited(true);
                        setForm((p) => ({ ...p, slug: slugify(e.target.value) }));
                      }}
                      placeholder="magnesium-ashwagandha-focus"
                      className="w-full bg-transparent py-2.5 pl-1 font-mono text-xs text-[#061B3A] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#354B66]">
                    Short Excerpt / Card Summary *
                  </label>
                  <input
                    type="text"
                    value={form.excerpt}
                    onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                    placeholder="1–2 sentence summary shown on blog cards and homepage preview"
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3.5 py-2.5 text-sm text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Write / Preview Tabs + Formatting Toolbar */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EEF5] pb-2.5">
                  <div className="inline-flex rounded-xl bg-[#F3F7FB] p-1">
                    <button
                      type="button"
                      onClick={() => setEditorTab('write')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        editorTab === 'write'
                          ? 'bg-white text-[#061B3A] shadow-xs'
                          : 'text-[#5A6C82] hover:text-[#061B3A]'
                      }`}
                    >
                      <PenSquare className="h-3.5 w-3.5" />
                      <span>Write Article</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorTab('preview')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        editorTab === 'preview'
                          ? 'bg-white text-[#061B3A] shadow-xs'
                          : 'text-[#5A6C82] hover:text-[#061B3A]'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Live Preview</span>
                    </button>
                  </div>

                  {editorTab === 'write' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => insertSnippet('## Section Subheading')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D8E2EA] px-2.5 py-1 text-[11px] font-medium text-[#354B66] hover:bg-[#F3F7FB] cursor-pointer"
                      >
                        <Heading2 className="h-3.5 w-3.5 text-[#075CA8]" />
                        <span>Subheading</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertSnippet('- Key clinical takeaway point')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D8E2EA] px-2.5 py-1 text-[11px] font-medium text-[#354B66] hover:bg-[#F3F7FB] cursor-pointer"
                      >
                        <List className="h-3.5 w-3.5 text-[#075CA8]" />
                        <span>Bullet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertSnippet('> Key Takeaway: Highlight an important clinical insight here.')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D8E2EA] px-2.5 py-1 text-[11px] font-medium text-[#354B66] hover:bg-[#F3F7FB] cursor-pointer"
                      >
                        <Quote className="h-3.5 w-3.5 text-[#075CA8]" />
                        <span>Callout</span>
                      </button>
                    </div>
                  )}
                </div>

                {editorTab === 'write' ? (
                  <>
                    <textarea
                      rows={14}
                      value={form.bodyText}
                      onChange={(e) => handleBodyChange(e.target.value)}
                      placeholder={`Write your full journal entry or wellness blog post here...\n\nSeparate paragraphs with a blank line.\n\n## Use ## for Section Subheadings\n\n- Start lines with - for bullet takeaways\n\n> Start with > for clinical callout notes`}
                      className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] p-4 text-sm leading-relaxed text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                    />
                    <div className="flex items-center justify-between text-[11px] text-[#5A6C82]">
                      <span>
                        Supports <code className="font-mono text-[#075CA8]">## Heading</code>,{' '}
                        <code className="font-mono text-[#075CA8]">- Bullet</code>, and{' '}
                        <code className="font-mono text-[#075CA8]">&gt; Callout</code>
                      </span>
                      <span className="font-mono tabular-nums">
                        {form.bodyText.trim().split(/\s+/).filter(Boolean).length} words · {form.readTime}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="min-h-[340px] rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] p-6 space-y-4">
                    <div className="text-xs font-mono text-[#075CA8]">
                      {form.digestNumber} · {form.category} · {form.readTime}
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#061B3A]">
                      {form.title || 'Untitled Journal Article'}
                    </h3>
                    {form.excerpt && (
                      <p className="text-sm font-medium text-[#465970] italic">{form.excerpt}</p>
                    )}
                    <div className="space-y-3 border-t border-[#D8E2EA] pt-4 text-sm leading-relaxed text-[#2C4058]">
                      {previewBlocks.length === 0 ? (
                        <p className="text-[#8095AD]">Start writing in the Write tab to preview your article here.</p>
                      ) : (
                        previewBlocks.map((block, i) => {
                          if (block.startsWith('## ')) {
                            return (
                              <h4 key={i} className="pt-2 font-display text-lg font-bold text-[#061B3A]">
                                {block.replace(/^##\s+/, '')}
                              </h4>
                            );
                          }
                          if (block.startsWith('> ')) {
                            return (
                              <blockquote
                                key={i}
                                className="rounded-r-xl border-l-4 border-[#075CA8] bg-[#E9F6FD]/70 px-4 py-3 text-sm font-medium text-[#061B3A]"
                              >
                                {block.replace(/^>\s+/, '')}
                              </blockquote>
                            );
                          }
                          if (block.split('\n').every((l) => l.trim().startsWith('- '))) {
                            return (
                              <ul key={i} className="list-disc space-y-1.5 pl-5">
                                {block.split('\n').map((l, j) => (
                                  <li key={j}>{l.trim().replace(/^-\s+/, '')}</li>
                                ))}
                              </ul>
                            );
                          }
                          return <p key={i}>{block}</p>;
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* SEO Optimizer Card */}
            <div className="rounded-2xl border border-[#D8E2EA] bg-white p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#E6EEF5] pb-3.5">
                <div className="flex items-center gap-2">
                  <Globe className="h-5 w-5 text-[#075CA8]" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#061B3A]">
                      SEO Optimizer &amp; Search Snippet Preview
                    </h3>
                    <p className="text-xs text-[#5A6C82]">
                      Automatically generates OpenGraph tags, Twitter cards, and Schema.org BlogPosting JSON-LD
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 font-mono text-[10px] font-semibold text-emerald-700">
                  Schema.org Ready
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[#354B66]">
                    <span>SEO Meta Title (Optimal: 30–60 chars)</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        titleLen >= 30 && titleLen <= 65 ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    >
                      {titleLen} chars
                    </span>
                  </div>
                  <input
                    type="text"
                    value={form.metaTitle}
                    onChange={(e) => setForm((p) => ({ ...p, metaTitle: e.target.value }))}
                    placeholder={form.title || 'Custom SEO page title for Google search results'}
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3.5 py-2.5 text-sm text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[#354B66]">
                    <span>SEO Meta Description (Optimal: 120–160 chars)</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        descLen >= 110 && descLen <= 165 ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    >
                      {descLen} chars
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={form.metaDescription}
                    onChange={(e) => setForm((p) => ({ ...p, metaDescription: e.target.value }))}
                    placeholder={form.excerpt || 'Compelling 1–2 sentence search engine description with key wellness benefits'}
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3.5 py-2.5 text-sm text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#354B66]">
                    Focus Keywords (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.keywords}
                    onChange={(e) => setForm((p) => ({ ...p, keywords: e.target.value }))}
                    placeholder="COREAA Daily Vitality, Ashwagandha benefits, bioavailability, clinical nutrition"
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3.5 py-2.5 text-sm text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Google Search Preview */}
              <div className="rounded-xl border border-[#E6EEF5] bg-[#F9F9FF] p-4 space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#5A6C82]">
                  Live Google Search Preview
                </p>
                <p className="truncate font-mono text-xs text-emerald-700">
                  tbdwellness.com › journal › {form.slug || 'your-article-slug'}
                </p>
                <p className="text-base font-semibold text-[#1A0DAB] line-clamp-1">
                  {previewTitle}
                </p>
                <p className="text-xs leading-relaxed text-[#4D5156] line-clamp-2">
                  {previewDesc}
                </p>
              </div>
            </div>
          </div>

          {/* Right 4 Columns: Metadata & Cover Image */}
          <div className="space-y-6 xl:col-span-4">
            {/* Publishing Settings */}
            <div className="rounded-2xl border border-[#D8E2EA] bg-white p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-[#061B3A]">
                Publishing Details
              </h3>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#354B66]">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3.5 py-2.5 text-sm text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#354B66]">Author</label>
                  <input
                    type="text"
                    value={form.author}
                    onChange={(e) => setForm((p) => ({ ...p, author: e.target.value }))}
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3 py-2 text-xs text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#354B66]">Read Time</label>
                  <input
                    type="text"
                    value={form.readTime}
                    onChange={(e) => setForm((p) => ({ ...p, readTime: e.target.value }))}
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3 py-2 text-xs text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#354B66]">Author Role</label>
                <input
                  type="text"
                  value={form.authorRole}
                  onChange={(e) => setForm((p) => ({ ...p, authorRole: e.target.value }))}
                  className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3 py-2 text-xs text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#354B66]">Publish Date</label>
                  <input
                    type="text"
                    value={form.date}
                    onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                    placeholder="November 2026"
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3 py-2 text-xs text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#354B66]">Study Ref (Opt.)</label>
                  <input
                    type="text"
                    value={form.studyRef}
                    onChange={(e) => setForm((p) => ({ ...p, studyRef: e.target.value }))}
                    placeholder="PMID / ISO Ref"
                    className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3 py-2 font-mono text-xs text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-[#E6EEF5] bg-[#F9F9FF] px-3.5 py-2.5 text-xs font-medium text-[#061B3A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                  className="h-4 w-4 accent-[#075CA8]"
                />
                <span>Pin as Featured Hero Banner on Journal Page</span>
              </label>
            </div>

            {/* Cover Visual Picker */}
            <div className="rounded-2xl border border-[#D8E2EA] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#061B3A]">
                  <ImageIcon className="h-4 w-4 text-[#075CA8]" />
                  <span>Cover Image</span>
                </h3>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2EA] px-2.5 py-1 text-[11px] font-semibold text-[#075CA8] hover:bg-[#E9F6FD] cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload</span>
                  <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                </label>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#D8E2EA] bg-[#F3F7FB]">
                <ResilientImage
                  src={form.image}
                  alt="Article cover preview"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#5A6C82]">
                  Custom Image URL
                </label>
                <input
                  type="text"
                  value={form.image}
                  onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
                  placeholder="/assets/aistudio/... or https://..."
                  className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3 py-2 font-mono text-[11px] text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <p className="mb-2 text-[11px] font-semibold text-[#5A6C82]">
                  Quick Pick — TBD Brand Visuals
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {JOURNAL_COVER_PRESETS.map((preset) => {
                    const selected = form.image === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        title={preset.label}
                        onClick={() => setForm((p) => ({ ...p, image: preset.url }))}
                        className={`overflow-hidden rounded-lg border-2 transition cursor-pointer ${
                          selected
                            ? 'border-[#075CA8] ring-2 ring-[#16B5E6]/40'
                            : 'border-transparent hover:border-[#90CDFF]'
                        }`}
                      >
                        <ResilientImage
                          src={preset.url}
                          alt={preset.label}
                          className="aspect-square w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // LIST / MANAGEMENT VIEW (ALL JOURNAL & BLOG POSTS)
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D8E2EA] bg-white p-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#008FD3]">
            <BookOpen className="h-4 w-4" />
            <span>CONTENT STUDIO · JOURNAL &amp; BLOG CMS</span>
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-[#061B3A]">
            Journal Entries &amp; Blog Articles
          </h2>
          <p className="mt-0.5 text-xs text-[#5A6C82]">
            Write, edit, feature, and SEO-optimize articles shown on the storefront Journal &amp; Blog page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setStoreRoute('journal')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E2EA] bg-white px-4 py-2.5 text-xs font-semibold text-[#354B66] hover:border-[#075CA8] hover:text-[#075CA8] cursor-pointer"
          >
            <ExternalLink className="h-4 w-4" />
            <span>View Live Blog</span>
          </button>
          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center gap-2 rounded-xl bg-[#075CA8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#004481] cursor-pointer"
          >
            <PenSquare className="h-4 w-4" />
            <span>Write New Article / Journal</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#D8E2EA] bg-white p-4">
          <p className="text-xs font-medium text-[#5A6C82]">Total Articles</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#061B3A] tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D8E2EA] bg-white p-4">
          <p className="text-xs font-medium text-[#5A6C82]">Published Live</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {stats.published}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D8E2EA] bg-white p-4">
          <p className="text-xs font-medium text-[#5A6C82]">Drafts</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-600 tabular-nums">
            {stats.drafts}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D8E2EA] bg-white p-4">
          <p className="text-xs font-medium text-[#5A6C82]">Custom SEO Meta</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#075CA8] tabular-nums">
            {stats.seoOptimized}
          </p>
        </div>
      </div>

      {/* Filter & Quick Category Creator */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#D8E2EA] bg-white p-4 lg:col-span-8">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E9CC0]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles by title, keyword, or author..."
              className="w-full rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] py-2 pl-10 pr-4 text-xs text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3.5 py-2 text-xs font-medium text-[#061B3A] focus:border-[#008FD3] focus:outline-none"
          >
            <option value="All">All Categories</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <form
          onSubmit={handleAddCategory}
          className="flex items-center gap-2 rounded-2xl border border-[#D8E2EA] bg-white p-4 lg:col-span-4"
        >
          <Tag className="h-4 w-4 shrink-0 text-[#075CA8]" />
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="Add blog category..."
            className="min-w-0 flex-1 rounded-xl border border-[#D8E2EA] bg-[#F9F9FF] px-3 py-2 text-xs text-[#061B3A] focus:border-[#008FD3] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={addingCategory || !newCategoryName.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-[#061B3A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#075CA8] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Articles Table */}
      <div className="overflow-hidden rounded-2xl border border-[#D8E2EA] bg-white">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#5A6C82]">Loading journal articles...</div>
        ) : filteredArticles.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileText className="mx-auto h-10 w-10 text-[#9BB5D2]" />
            <p className="font-display text-base font-bold text-[#061B3A]">No articles found</p>
            <p className="text-xs text-[#5A6C82]">
              Start writing your first SEO-optimized wellness blog or clinical journal post.
            </p>
            <button
              type="button"
              onClick={openNewEditor}
              className="inline-flex items-center gap-2 rounded-xl bg-[#075CA8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004481] cursor-pointer"
            >
              <PenSquare className="h-4 w-4" />
              <span>Write Article</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#EDF2F7]">
            {filteredArticles.map((article) => {
              const isDraft = article.status === 'Draft';
              return (
                <div
                  key={article.id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F9F9FF]/70 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-[#D8E2EA] bg-[#F3F7FB]">
                      <ResilientImage
                        src={resolveJournalImage(article.image)}
                        alt={article.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-[#075CA8]">
                          {article.digestNumber}
                        </span>
                        <span className="rounded-full bg-[#E9F6FD] px-2.5 py-0.5 font-semibold text-[#075CA8]">
                          {article.category}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            isDraft
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {isDraft ? 'Draft' : 'Published'}
                        </span>
                        {article.featured && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#061B3A] px-2.5 py-0.5 font-semibold text-[#16B5E6]">
                            <Sparkles className="h-3 w-3" />
                            Featured
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-sm font-bold text-[#061B3A] line-clamp-1">
                        {article.title}
                      </h3>
                      <p className="text-xs text-[#5A6C82] line-clamp-1">{article.excerpt}</p>
                      <p className="text-[11px] text-[#7E9CC0]">
                        {article.author} · {article.date} · {article.readTime}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleFeatured(article)}
                      title={article.featured ? 'Unfeature' : 'Pin as Featured Banner'}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition cursor-pointer ${
                        article.featured
                          ? 'border-amber-300 bg-amber-50 text-amber-600'
                          : 'border-[#D8E2EA] text-[#5A6C82] hover:border-[#075CA8] hover:text-[#075CA8]'
                      }`}
                    >
                      <Star className={`h-4 w-4 ${article.featured ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(article)}
                      className="rounded-lg border border-[#D8E2EA] px-2.5 py-1.5 text-[11px] font-semibold text-[#354B66] hover:border-[#075CA8] hover:text-[#075CA8] cursor-pointer"
                    >
                      {isDraft ? 'Publish' : 'Move to Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditEditor(article)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#E9F6FD] px-3 py-1.5 text-[11px] font-semibold text-[#075CA8] hover:bg-[#075CA8] hover:text-white transition cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(article)}
                      aria-label={`Delete ${article.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
