'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  CreditCard,
  Database,
  Download,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  History,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  Megaphone,
  Monitor,
  Package,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Send,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Tablet,
  Tags,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { applyAiOperations, type AiEditResponse } from '@/builder/ai/applyOperations';
import {
  cloneNodeWithNewIds,
  createNodeId,
  findNodeById,
  insertChildNode,
  insertNodeAtTarget,
  moveNodeRelative,
  moveNodeToTarget,
  removeNodeById,
  updateNodeById,
  type BuilderNode,
  type PageDocument,
} from '@/builder/ast';
import { ensureComponentsRegistered } from '@/builder/components/registerAll';
import { createDefaultProps, getRegisteredComponent, listRegisteredComponents } from '@/builder/registry';
import { NodeRenderer, type CanvasDragState, type DropPosition } from '@/builder/renderer';
import { DEFAULT_STOREFRONT_PAGE, WIDGET_PRESETS } from '@/builder/templates';
import {
  applyTemplateStyleJson,
  createBlankPageDocument,
  createStarterPageDocument,
  extractTemplateStyleJson,
  type ParsedTemplateImport,
} from '@/builder/templateStyle';
import type {
  CatalogCategory,
  CatalogDiscount,
  CatalogMarketing,
  CatalogOrder,
  CatalogPayments,
  CatalogProduct,
  StoreCatalog,
} from '@/lib/catalogPersistence';
import { ImportStyleModal } from './ImportStyleModal';

type Viewport = 'desktop' | 'tablet' | 'mobile';

const VIEWPORT_WIDTHS: Record<Viewport, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

const VIEWPORT_LABELS: Record<Viewport, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

interface SnapshotItem {
  id: string;
  storeSlug: string;
  pageSlug: string;
  sessionId: string;
  source: 'save' | 'ai';
  summary: string;
  treeJson: string;
  createdAt: string;
}

interface StorePageSummary {
  id: string;
  storeSlug: string;
  pageSlug: string;
  title: string;
  updatedAt?: string;
}

export function StudioEditor({ initialDoc }: { initialDoc?: PageDocument }) {
  ensureComponentsRegistered();

  const [sessionId] = useState<string>(
    () => `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );
  const [doc, setDoc] = useState<PageDocument>(initialDoc ?? DEFAULT_STOREFRONT_PAGE);
  const [history, setHistory] = useState<BuilderNode[]>([]);
  const [future, setFuture] = useState<BuilderNode[]>([]);
  const [selectedId, setSelectedId] = useState<string>('hero_heading');
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [leftTab, setLeftTab] = useState<'store' | 'backend'>('store');
  const [backendTab, setBackendTab] = useState<
    'products' | 'categories' | 'orders' | 'payments' | 'marketing'
  >('products');
  const [storeView, setStoreView] = useState<'pages' | 'layers' | 'components' | 'history'>('pages');
  const [historyReturnView, setHistoryReturnView] = useState<'pages' | 'layers' | 'components'>('pages');
  const [storePages, setStorePages] = useState<StorePageSummary[]>([]);
  const [pagesLoading, setPagesLoading] = useState<boolean>(false);
  const [loadingPageSlug, setLoadingPageSlug] = useState<string | null>(null);
  const [showAddPage, setShowAddPage] = useState<boolean>(false);
  const [newPageTitle, setNewPageTitle] = useState<string>('');
  const [newPageSlug, setNewPageSlug] = useState<string>('');
  const [newPageStarter, setNewPageStarter] = useState<'blank' | 'starter'>('blank');
  const [creatingPage, setCreatingPage] = useState<boolean>(false);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [dragState, setDragState] = useState<CanvasDragState>({
    draggingId: null,
    targetId: null,
    position: null,
  });
  const [draggingPalette, setDraggingPalette] = useState<{
    kind: 'preset' | 'component';
    key: string;
  } | null>(null);
  const [recentlyMovedId, setRecentlyMovedId] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<StoreCatalog | null>(null);
  const [catalogSaving, setCatalogSaving] = useState<boolean>(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [newProductTitle, setNewProductTitle] = useState<string>('');
  const [newProductPrice, setNewProductPrice] = useState<string>('49');
  const [newProductCategory, setNewProductCategory] = useState<string>('Apparel');
  const [showAddProduct, setShowAddProduct] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [newDiscountCode, setNewDiscountCode] = useState<string>('');
  const [newDiscountPercent, setNewDiscountPercent] = useState<string>('15');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiHistory, setAiHistory] = useState<Array<{ prompt: string; summary: string; mode?: string }>>([]);
  const [snapshots, setSnapshots] = useState<SnapshotItem[]>([]);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const selectedNode = useMemo(() => findNodeById(doc.root, selectedId), [doc.root, selectedId]);
  const selectedMeta = selectedNode ? getRegisteredComponent(selectedNode.type) : undefined;

  const refreshSnapshots = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/pages/history?storeSlug=${encodeURIComponent(doc.storeSlug)}&pageSlug=${encodeURIComponent(doc.pageSlug)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = (await res.json()) as { snapshots?: SnapshotItem[] };
        if (Array.isArray(data.snapshots)) {
          setSnapshots(data.snapshots);
        }
      }
    } catch {
      // ignore fetch error
    }
  }, [doc.storeSlug, doc.pageSlug]);

  useEffect(() => {
    void refreshSnapshots();
  }, [refreshSnapshots]);

  const refreshStorePages = useCallback(async () => {
    setPagesLoading(true);
    try {
      const res = await fetch(
        `/api/pages?storeSlug=${encodeURIComponent(doc.storeSlug)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = (await res.json()) as { pages?: StorePageSummary[] };
        if (Array.isArray(data.pages)) {
          setStorePages(data.pages);
        }
      }
    } catch {
      // ignore fetch error
    } finally {
      setPagesLoading(false);
    }
  }, [doc.storeSlug]);

  useEffect(() => {
    void refreshStorePages();
  }, [refreshStorePages]);

  const refreshCatalog = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/catalog?storeSlug=${encodeURIComponent(doc.storeSlug)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const data = (await res.json()) as { catalog?: StoreCatalog };
        if (data.catalog) {
          setCatalog(data.catalog);
          if (data.catalog.categories.length > 0) {
            setNewProductCategory((prev) =>
              data.catalog!.categories.some((c) => c.name === prev)
                ? prev
                : data.catalog!.categories[0].name
            );
          }
        }
      }
    } catch {
      // ignore fetch error
    }
  }, [doc.storeSlug]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  async function persistCatalog(next: StoreCatalog) {
    setCatalog(next);
    setCatalogSaving(true);
    try {
      const res = await fetch('/api/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug: next.storeSlug,
          categories: next.categories,
          products: next.products,
          orders: next.orders,
          payments: next.payments,
          marketing: next.marketing,
          settings: next.settings,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { catalog?: StoreCatalog };
        if (data.catalog) setCatalog(data.catalog);
      }
    } finally {
      setCatalogSaving(false);
    }
  }

  function handleAddProduct() {
    if (!catalog || !newProductTitle.trim()) return;
    const price = Number.parseFloat(newProductPrice);
    const product: CatalogProduct = {
      id: `prod_${Date.now().toString(36)}`,
      title: newProductTitle.trim(),
      price: Number.isFinite(price) && price >= 0 ? price : 0,
      category: newProductCategory || catalog.categories[0]?.name || 'General',
      image:
        'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=600&q=80',
      stock: 20,
      active: true,
    };
    void persistCatalog({
      ...catalog,
      products: [product, ...catalog.products],
    });
    setNewProductTitle('');
    setNewProductPrice('49');
    setShowAddProduct(false);
  }

  function handleUpdateProduct(id: string, patch: Partial<CatalogProduct>) {
    if (!catalog) return;
    void persistCatalog({
      ...catalog,
      products: catalog.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  }

  function handleDeleteProduct(id: string) {
    if (!catalog) return;
    void persistCatalog({
      ...catalog,
      products: catalog.products.filter((p) => p.id !== id),
    });
    if (editingProductId === id) setEditingProductId(null);
  }

  function handleAddCategory() {
    if (!catalog || !newCategoryName.trim()) return;
    const name = newCategoryName.trim();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    if (catalog.categories.some((c) => c.slug === slug)) return;
    const category: CatalogCategory = {
      id: `cat_${Date.now().toString(36)}`,
      name,
      slug: slug || `cat-${Date.now()}`,
    };
    void persistCatalog({
      ...catalog,
      categories: [...catalog.categories, category],
    });
    setNewCategoryName('');
  }

  function handleDeleteCategory(id: string) {
    if (!catalog) return;
    void persistCatalog({
      ...catalog,
      categories: catalog.categories.filter((c) => c.id !== id),
    });
  }

  function handleUpdateOrderStatus(id: string, status: CatalogOrder['status']) {
    if (!catalog) return;
    void persistCatalog({
      ...catalog,
      orders: catalog.orders.map((o) => (o.id === id ? { ...o, status } : o)),
    });
  }

  function handleUpdatePayments(patch: Partial<CatalogPayments>) {
    if (!catalog) return;
    const nextPayments = { ...catalog.payments, ...patch };
    void persistCatalog({
      ...catalog,
      payments: nextPayments,
      settings: {
        ...catalog.settings,
        currency: nextPayments.currency,
        taxRate: nextPayments.taxRate,
      },
    });
  }

  function handleUpdateMarketing(patch: Partial<CatalogMarketing>) {
    if (!catalog) return;
    const nextMarketing = { ...catalog.marketing, ...patch };
    void persistCatalog({
      ...catalog,
      marketing: nextMarketing,
      settings: {
        ...catalog.settings,
        freeShippingThreshold: nextMarketing.freeShippingThreshold,
      },
    });
  }

  function handleAddDiscount() {
    if (!catalog || !newDiscountCode.trim()) return;
    const code = newDiscountCode.trim().toUpperCase();
    const percentOff = Math.max(1, Math.min(100, Number.parseInt(newDiscountPercent, 10) || 10));
    const discount: CatalogDiscount = {
      id: `disc_${Date.now().toString(36)}`,
      code,
      percentOff,
      active: true,
    };
    handleUpdateMarketing({
      discounts: [discount, ...catalog.marketing.discounts],
    });
    setNewDiscountCode('');
    setNewDiscountPercent('15');
  }

  function handleToggleDiscount(id: string) {
    if (!catalog) return;
    handleUpdateMarketing({
      discounts: catalog.marketing.discounts.map((d) =>
        d.id === id ? { ...d, active: !d.active } : d
      ),
    });
  }

  function handleDeleteDiscount(id: string) {
    if (!catalog) return;
    handleUpdateMarketing({
      discounts: catalog.marketing.discounts.filter((d) => d.id !== id),
    });
  }

  const displayedPages = useMemo(() => {
    const hasCurrent = storePages.some((p) => p.pageSlug === doc.pageSlug);
    if (hasCurrent) return storePages;
    return [
      {
        id: doc.id,
        storeSlug: doc.storeSlug,
        pageSlug: doc.pageSlug,
        title: doc.title,
        updatedAt: doc.updatedAt,
      },
      ...storePages,
    ];
  }, [storePages, doc.id, doc.storeSlug, doc.pageSlug, doc.title, doc.updatedAt]);

  async function handleOpenPage(pageSlug: string) {
    if (pageSlug === doc.pageSlug) {
      setStoreView('layers');
      return;
    }
    setLoadingPageSlug(pageSlug);
    try {
      const res = await fetch(
        `/api/pages?storeSlug=${encodeURIComponent(doc.storeSlug)}&pageSlug=${encodeURIComponent(pageSlug)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { page?: PageDocument };
      if (data.page) {
        setDoc(data.page);
        setHistory([]);
        setFuture([]);
        setSelectedId(data.page.root.id);
        setStoreView('layers');
      }
    } catch {
      setStatusMessage(`Failed to load page "${pageSlug}"`);
    } finally {
      setLoadingPageSlug(null);
    }
  }

  const commitRoot = useCallback(
    (nextRoot: BuilderNode) => {
      setHistory((prev) => [...prev.slice(-29), doc.root]);
      setFuture([]);
      setDoc((prev) => ({
        ...prev,
        root: nextRoot,
        updatedAt: new Date().toISOString(),
      }));
      setSaveStatus('idle');
    },
    [doc.root]
  );

  const handleUndo = useCallback(() => {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setFuture((prev) => [doc.root, ...prev]);
    setDoc((prev) => ({ ...prev, root: previous }));
  }, [history, doc.root]);

  const handleRedo = useCallback(() => {
    if (!future.length) return;
    const [next, ...rest] = future;
    setFuture(rest);
    setHistory((prev) => [...prev, doc.root]);
    setDoc((prev) => ({ ...prev, root: next }));
  }, [future, doc.root]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  function handleUpdateProp(key: string, value: unknown) {
    if (!selectedNode) return;
    const nextRoot = updateNodeById(doc.root, selectedNode.id, (n) => ({
      ...n,
      props: { ...n.props, [key]: value },
    }));
    commitRoot(nextRoot);
  }

  function handleUpdateStyle(key: string, value: string) {
    if (!selectedNode) return;
    const nextRoot = updateNodeById(doc.root, selectedNode.id, (n) => ({
      ...n,
      styles: { ...(n.styles ?? {}), [key]: value || undefined },
    }));
    commitRoot(nextRoot);
  }

  function handleDeleteNode(id: string) {
    if (id === doc.root.id) return;
    const nextRoot = removeNodeById(doc.root, id);
    commitRoot(nextRoot);
    if (selectedId === id) setSelectedId(doc.root.id);
  }

  function handleDuplicateNode(id: string) {
    if (id === doc.root.id || !selectedNode) return;
    const cloned = cloneNodeWithNewIds(selectedNode);
    const nextRoot = insertChildNode(doc.root, doc.root.id, cloned);
    commitRoot(nextRoot);
    setSelectedId(cloned.id);
  }

  async function persistPageChanges(
    nextRoot: BuilderNode,
    nextTitle: string,
    summary: string
  ) {
    setSaveStatus('saving');
    setStatusMessage('');
    try {
      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug: doc.storeSlug,
          pageSlug: doc.pageSlug,
          title: nextTitle,
          treeJson: JSON.stringify(nextRoot),
          sessionId,
          summary,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `HTTP ${res.status}`);
      }
      setSaveStatus('saved');
      setStatusMessage(summary);
      void refreshSnapshots();
      void refreshStorePages();
    } catch (err) {
      setSaveStatus('error');
      setStatusMessage(err instanceof Error ? `Save failed (${err.message})` : 'Save failed');
    }
  }

  async function handleSave() {
    await persistPageChanges(doc.root, doc.title, 'Saved to backend-service');
  }

  async function handleAiEdit(overridePrompt?: string) {
    const instruction = (overridePrompt ?? aiPrompt).trim();
    if (!instruction || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction,
          root: doc.root,
          selectedId,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `HTTP ${res.status}`);
      }
      const data = (await res.json()) as AiEditResponse;
      if (data.operations.length > 0) {
        const { nextRoot, appliedCount, errors } = applyAiOperations(doc.root, data.operations);
        if (appliedCount > 0) {
          // Record pre-AI checkpoint for this session so user can always roll back to right before the AI edit
          await fetch('/api/pages/history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'record',
              storeSlug: doc.storeSlug,
              pageSlug: doc.pageSlug,
              sessionId,
              source: 'save',
              summary: 'Pre-AI session checkpoint',
              treeJson: JSON.stringify(doc.root),
            }),
          }).catch(() => undefined);

          commitRoot(nextRoot);

          // Persist AI edit snapshot to backend history (up to 20 snapshots)
          await fetch('/api/pages/history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'record',
              storeSlug: doc.storeSlug,
              pageSlug: doc.pageSlug,
              sessionId,
              source: 'ai',
              summary: `AI: ${instruction}`,
              treeJson: JSON.stringify(nextRoot),
            }),
          }).catch(() => undefined);

          void refreshSnapshots();
      void refreshStorePages();
        }
        const suffix = errors.length ? ` (${errors.length} skipped)` : '';
        setAiHistory((prev) => [
          { prompt: instruction, summary: `${data.summary}${suffix}`, mode: data.mode },
          ...prev.slice(0, 9),
        ]);
      } else {
        setAiHistory((prev) => [
          { prompt: instruction, summary: data.summary, mode: data.mode },
          ...prev.slice(0, 9),
        ]);
      }
      if (!overridePrompt) setAiPrompt('');
    } catch (err) {
      setAiHistory((prev) => [
        {
          prompt: instruction,
          summary: err instanceof Error ? `Error: ${err.message}` : 'AI edit failed',
        },
        ...prev.slice(0, 9),
      ]);
    } finally {
      setAiLoading(false);
    }
  }

  async function handleRestoreSnapshot(snapshotId: string) {
    setRestoringId(snapshotId);
    try {
      const res = await fetch('/api/pages/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'restore',
          storeSlug: doc.storeSlug,
          pageSlug: doc.pageSlug,
          snapshotId,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        restored?: boolean;
        treeJson?: string;
        summary?: string;
      };
      if (data.restored && data.treeJson) {
        const parsedRoot = JSON.parse(data.treeJson) as BuilderNode;
        commitRoot(parsedRoot);
        setSaveStatus('saved');
        setStatusMessage(`Rolled back: ${data.summary || 'snapshot'}`);
        void refreshSnapshots();
      void refreshStorePages();
      }
    } catch (err) {
      setSaveStatus('error');
      setStatusMessage(err instanceof Error ? `Rollback failed (${err.message})` : 'Rollback failed');
    } finally {
      setRestoringId(null);
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.storeSlug}-${doc.pageSlug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function triggerDropAnimation(nodeId: string) {
    setRecentlyMovedId(nodeId);
    setTimeout(() => {
      setRecentlyMovedId((curr) => (curr === nodeId ? null : curr));
    }, 350);
  }

  function buildNodeFromPalette(kind: 'preset' | 'component', key: string): BuilderNode | null {
    if (kind === 'preset') {
      const preset = WIDGET_PRESETS.find((p) => p.id === key);
      return preset ? cloneNodeWithNewIds(preset.build()) : null;
    }
    const meta = getRegisteredComponent(key);
    if (!meta) return null;
    return {
      id: createNodeId(meta.name.toLowerCase()),
      type: meta.name,
      label: meta.displayName,
      props: createDefaultProps(meta),
      ...(meta.defaultStyles ? { styles: { ...meta.defaultStyles } } : {}),
      ...(meta.acceptsChildren ? { children: [] } : {}),
    };
  }

  function handleInsertFromPalette(kind: 'preset' | 'component', key: string) {
    const node = buildNodeFromPalette(kind, key);
    if (!node) return;
    const targetParent =
      selectedNode && selectedMeta?.acceptsChildren && !selectedMeta.isRepeater
        ? selectedNode.id
        : doc.root.id;
    commitRoot(insertChildNode(doc.root, targetParent, node));
    setSelectedId(node.id);
    triggerDropAnimation(node.id);
    setStatusMessage(`Added ${node.label || node.type}`);
  }

  function computeDropPosition(
    rect: DOMRect,
    clientY: number,
    acceptsChildren: boolean,
    isRoot: boolean
  ): DropPosition {
    if (isRoot) return 'inside';
    const relY = (clientY - rect.top) / Math.max(1, rect.height);
    if (acceptsChildren) {
      if (relY < 0.25) return 'before';
      if (relY > 0.75) return 'after';
      return 'inside';
    }
    return relY < 0.5 ? 'before' : 'after';
  }

  function handleCanvasDragStart(id: string, e: React.DragEvent) {
    setDraggingPalette(null);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
    setDragState({ draggingId: id, targetId: null, position: null });
  }

  function handleCanvasDragOver(targetId: string, acceptsChildren: boolean, e: React.DragEvent) {
    if (!dragState.draggingId && !draggingPalette) return;
    if (dragState.draggingId === targetId) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const pos = computeDropPosition(rect, e.clientY, acceptsChildren, targetId === doc.root.id);
    if (dragState.targetId !== targetId || dragState.position !== pos) {
      setDragState((prev) => ({ ...prev, targetId, position: pos }));
    }
  }

  function handleCanvasDrop(targetId: string, acceptsChildren: boolean, e: React.DragEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const pos = computeDropPosition(rect, e.clientY, acceptsChildren, targetId === doc.root.id);

    if (draggingPalette) {
      const created = buildNodeFromPalette(draggingPalette.kind, draggingPalette.key);
      if (created) {
        commitRoot(insertNodeAtTarget(doc.root, created, targetId, pos));
        setSelectedId(created.id);
        triggerDropAnimation(created.id);
        setStatusMessage(`Dropped ${created.label || created.type}`);
      }
    } else if (dragState.draggingId && dragState.draggingId !== targetId) {
      const nextRoot = moveNodeToTarget(doc.root, dragState.draggingId, targetId, pos);
      if (nextRoot !== doc.root) {
        commitRoot(nextRoot);
        setSelectedId(dragState.draggingId);
        triggerDropAnimation(dragState.draggingId);
        setStatusMessage('Reordered component');
      }
    }

    setDragState({ draggingId: null, targetId: null, position: null });
    setDraggingPalette(null);
  }

  function handleCanvasDragEnd() {
    setDragState({ draggingId: null, targetId: null, position: null });
    setDraggingPalette(null);
  }

  async function handleCreatePage() {
    const title = newPageTitle.trim();
    if (!title || creatingPage) return;
    const cleanSlug =
      (newPageSlug.trim() || title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `page-${Date.now().toString(36)}`;

    setCreatingPage(true);
    setStatusMessage('');
    try {
      const newDoc =
        newPageStarter === 'starter'
          ? createStarterPageDocument(doc.storeSlug, cleanSlug, title)
          : createBlankPageDocument(doc.storeSlug, cleanSlug, title);

      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeSlug: newDoc.storeSlug,
          pageSlug: newDoc.pageSlug,
          title: newDoc.title,
          treeJson: JSON.stringify(newDoc.root),
          sessionId,
          summary: `Created page /${cleanSlug}`,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      setDoc(newDoc);
      setHistory([]);
      setFuture([]);
      setSelectedId(newDoc.root.id);
      setShowAddPage(false);
      setNewPageTitle('');
      setNewPageSlug('');
      setStoreView('layers');
      setSaveStatus('saved');
      setStatusMessage(`Created page /${cleanSlug}`);
      void refreshStorePages();
      void refreshSnapshots();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to create page');
    } finally {
      setCreatingPage(false);
    }
  }

  async function handleDeletePage(pageSlug: string) {
    if (pageSlug === 'home') return;
    try {
      const res = await fetch(
        `/api/pages?storeSlug=${encodeURIComponent(doc.storeSlug)}&pageSlug=${encodeURIComponent(pageSlug)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStorePages((prev) => prev.filter((p) => p.pageSlug !== pageSlug));
      if (doc.pageSlug === pageSlug) {
        await handleOpenPage('home');
      }
      setStatusMessage(`Deleted page /${pageSlug}`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to delete page');
    }
  }

  async function handleImportTemplateOrStyle(parsed: ParsedTemplateImport) {
    if (parsed.kind === 'document') {
      const nextTitle = parsed.title || doc.title;
      commitRoot(parsed.root);
      if (parsed.title) {
        setDoc((prev) => ({ ...prev, title: nextTitle }));
      }
      setSelectedId(parsed.root.id);
      triggerDropAnimation(parsed.root.id);
      await persistPageChanges(parsed.root, nextTitle, 'Imported & saved Page JSON');
      return;
    }

    const styledRoot = applyTemplateStyleJson(doc.root, parsed.style);
    commitRoot(styledRoot);
    triggerDropAnimation(styledRoot.id);
    await persistPageChanges(
      styledRoot,
      doc.title,
      `Applied & saved style: ${parsed.style.name || 'Custom JSON'}`
    );
  }

  return (
    <div className="flex h-screen flex-col bg-black text-white">
      {/* Top Studio Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-neutral-800/90 bg-[#0A0A0A] px-4">
        {/* Left: Back + Brand + Page Identity */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            title="Back to Home"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#141414] text-neutral-400 transition hover:border-neutral-700 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-2.5">
            <Link href="/" className="text-[15px] tracking-tight text-white">
              <span className="font-bold">anything</span>
              <span className="font-light text-neutral-400">ecom</span>
            </Link>
            <span className="hidden text-neutral-700 sm:inline">|</span>
            <div className="hidden leading-tight sm:block">
              <div className="text-xs font-medium text-neutral-200">
                {doc.title || doc.pageSlug}
              </div>
              <div className="text-[10px] text-neutral-500">
                {statusMessage || 'Visual storefront editor'}
              </div>
            </div>
          </div>
        </div>

        {/* Center: Breadcrumb */}
        <div className="hidden items-center gap-2 text-[13px] md:flex">
          <span className="font-medium text-neutral-500">{doc.storeSlug}</span>
          <span className="text-neutral-700">/</span>
          <span className="font-semibold text-white">{doc.pageSlug}</span>
        </div>

        {/* Right: History + Tools + White Primary CTA */}
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-neutral-800 bg-[#141414] p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!history.length}
              title="Undo"
              className="rounded-md p-1.5 text-neutral-400 transition hover:bg-neutral-800 hover:text-white disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!future.length}
              title="Redo"
              className="rounded-md p-1.5 text-neutral-400 transition hover:bg-neutral-800 hover:text-white disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mx-0.5 hidden h-5 w-px bg-neutral-800 sm:block" />

          <Link
            href="/templates"
            title="Browse Templates"
            className="hidden items-center gap-1.5 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-neutral-700 hover:text-white sm:flex"
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-neutral-400" />
            Templates
          </Link>
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            title="Import Template or Custom Style JSON"
            className="hidden items-center gap-1.5 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-neutral-700 hover:text-white sm:flex"
          >
            <Upload className="h-3.5 w-3.5 text-neutral-400" />
            Import Style
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            title="Export JSON"
            className="hidden items-center gap-1.5 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-neutral-700 hover:text-white md:flex"
          >
            <Download className="h-3.5 w-3.5 text-neutral-400" />
            JSON
          </button>
          <Link
            href={
              doc.pageSlug === 'home'
                ? `/store/${doc.storeSlug}`
                : `/store/${doc.storeSlug}/${doc.pageSlug}`
            }
            target="_blank"
            title="Preview Live Storefront"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-[#141414] text-neutral-400 transition hover:border-neutral-700 hover:text-white"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
            className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saveStatus === 'saving' ? 'Saving...' : 'Publish'}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex min-h-0 flex-1">
        {/* Far-Left Icon Rail */}
        <nav className="flex w-12 shrink-0 flex-col items-center justify-between border-r border-neutral-800/90 bg-[#0A0A0A] py-3">
          <div className="flex flex-col items-center gap-2">
            {(
              [
                ['store', Store, 'Store'],
                ['backend', Database, 'Backend'],
              ] as const
            ).map(([tab, Icon, label]) => {
              const active = leftTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  title={label}
                  onClick={() => setLeftTab(tab)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    active
                      ? 'bg-white text-black'
                      : 'text-neutral-500 hover:bg-[#141414] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2">
            <Link
              href="/templates"
              title="Templates"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-[#141414] hover:text-white"
            >
              <LayoutGrid className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={handleExportJson}
              title="Export JSON"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-[#141414] hover:text-white"
            >
              <Code2 className="h-4 w-4" />
            </button>
          </div>
        </nav>

        {/* Left Sidebar Panel */}
        <aside className="flex w-64 shrink-0 flex-col border-r border-neutral-800/90 bg-[#0A0A0A]">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-800/80 px-4 py-3">
            {leftTab === 'backend' ? (
              <>
                <span className="text-xs font-semibold text-white">Backend</span>
                <span className="shrink-0 rounded-md bg-[#141414] px-1.5 py-0.5 text-[10px] font-medium text-neutral-400">
                  {catalogSaving ? 'Saving...' : doc.storeSlug}
                </span>
              </>
            ) : (
              <>
                {storeView === 'layers' || storeView === 'components' ? (
                  <button
                    type="button"
                    onClick={() => setStoreView('pages')}
                    className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-white transition hover:text-neutral-300"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <span className="truncate">{doc.title || doc.pageSlug}</span>
                  </button>
                ) : storeView === 'history' ? (
                  <button
                    type="button"
                    onClick={() => setStoreView(historyReturnView)}
                    className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-white transition hover:text-neutral-300"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <span className="truncate">Snapshots</span>
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-white">Store</span>
                )}
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded-md bg-[#141414] px-1.5 py-0.5 text-[10px] font-medium text-neutral-400">
                    {storeView === 'history'
                      ? `${snapshots.length}/20`
                      : storeView === 'pages'
                        ? `${displayedPages.length} ${displayedPages.length === 1 ? 'page' : 'pages'}`
                        : doc.pageSlug}
                  </span>
                  {storeView !== 'pages' && storeView !== 'history' && (
                    <button
                      type="button"
                      title={storeView === 'components' ? 'Show Layers' : 'Insert Components'}
                      onClick={() =>
                        setStoreView(storeView === 'components' ? 'layers' : 'components')
                      }
                      className={`flex h-6 w-6 items-center justify-center rounded-md transition ${
                        storeView === 'components'
                          ? 'bg-white text-black'
                          : 'text-neutral-400 hover:bg-[#141414] hover:text-white'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Snapshots"
                    onClick={() => {
                      if (storeView === 'history') {
                        setStoreView(historyReturnView);
                      } else {
                        setHistoryReturnView(storeView);
                        setStoreView('history');
                      }
                    }}
                    className={`flex h-6 w-6 items-center justify-center rounded-md transition ${
                      storeView === 'history'
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:bg-[#141414] hover:text-white'
                    }`}
                  >
                    <History className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {leftTab === 'backend' ? (
              <div className="space-y-1.5">
                {(
                  [
                    ['products', Package, 'Products', catalog ? `${catalog.products.length}` : ''],
                    ['categories', Tags, 'Categories', catalog ? `${catalog.categories.length}` : ''],
                    ['orders', ShoppingBag, 'Orders', catalog ? `${catalog.orders.length}` : ''],
                    ['payments', CreditCard, 'Payments', catalog ? catalog.payments.currency : ''],
                    ['marketing', Megaphone, 'Marketing', catalog ? `${catalog.marketing.discounts.length}` : ''],
                  ] as const
                ).map(([tab, Icon, label, badge]) => {
                  const active = backendTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setBackendTab(tab)}
                      className={`group flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-neutral-700 bg-[#161616] text-white'
                          : 'border-transparent bg-[#121212] text-neutral-300 hover:border-neutral-800 hover:bg-[#181818] hover:text-white'
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                          active
                            ? 'border-neutral-600 bg-white text-black'
                            : 'border-neutral-800 bg-[#1A1A1A] text-neutral-400 group-hover:text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">{label}</div>
                      </div>
                      {badge && (
                        <span className="rounded-md bg-[#1C1C1C] px-1.5 py-0.5 text-[10px] font-medium text-neutral-400">
                          {badge}
                        </span>
                      )}
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-neutral-600 group-hover:text-white" />
                    </button>
                  );
                })}
              </div>
            ) : storeView === 'pages' ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddPage((v) => !v)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Page
                </button>

                {showAddPage && (
                  <div className="space-y-2 rounded-xl border border-neutral-800 bg-[#121212] p-3 text-xs">
                    <input
                      type="text"
                      value={newPageTitle}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewPageTitle(val);
                        setNewPageSlug(
                          val
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/(^-|-$)/g, '')
                        );
                      }}
                      placeholder="Page title (e.g. About Us)"
                      className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newPageSlug}
                      onChange={(e) => setNewPageSlug(e.target.value)}
                      placeholder="slug (e.g. about-us)"
                      className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                    />
                    <select
                      value={newPageStarter}
                      onChange={(e) =>
                        setNewPageStarter(e.target.value === 'starter' ? 'starter' : 'blank')
                      }
                      className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-xs text-white focus:border-white/40 focus:outline-none"
                    >
                      <option value="blank">Blank Page</option>
                      <option value="starter">Full Storefront Starter</option>
                    </select>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCreatePage()}
                        disabled={creatingPage || !newPageTitle.trim()}
                        className="flex-1 rounded-lg bg-white py-1.5 text-[11px] font-semibold text-black hover:bg-neutral-200 disabled:opacity-40"
                      >
                        {creatingPage ? 'Creating...' : 'Create Page'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddPage(false)}
                        className="rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-[11px] text-neutral-400 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {pagesLoading && displayedPages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-neutral-800 bg-[#121212] p-4 text-center text-[11px] text-neutral-500">
                    Loading pages...
                  </div>
                ) : (
                  displayedPages.map((page) => {
                    const isCurrent = page.pageSlug === doc.pageSlug;
                    const isLoading = loadingPageSlug === page.pageSlug;
                    return (
                      <div
                        key={page.pageSlug}
                        className={`group flex w-full items-center gap-1.5 rounded-xl border p-1.5 transition ${
                          isCurrent
                            ? 'border-neutral-700 bg-[#161616] text-white'
                            : 'border-transparent bg-[#121212] text-neutral-300 hover:border-neutral-800 hover:bg-[#181818] hover:text-white'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => void handleOpenPage(page.pageSlug)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 p-1 text-left"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-800 bg-[#1A1A1A] text-neutral-400 group-hover:text-white">
                            <FileText className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold">
                              {page.title || page.pageSlug}
                            </div>
                            <div className="truncate text-[10px] text-neutral-500">
                              {isLoading ? 'Loading...' : `/${page.pageSlug}`}
                            </div>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-neutral-600 group-hover:text-white" />
                        </button>
                        {page.pageSlug !== 'home' && (
                          <button
                            type="button"
                            onClick={() => void handleDeletePage(page.pageSlug)}
                            title={`Delete /${page.pageSlug}`}
                            className="rounded-lg p-1.5 text-neutral-600 opacity-0 transition hover:bg-red-950/60 hover:text-red-300 group-hover:opacity-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : storeView === 'layers' ? (
              <div className="space-y-3">
                <div className="flex gap-1 rounded-xl border border-neutral-800 bg-[#121212] p-1 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setStoreView('layers')}
                    className="flex-1 rounded-lg bg-white py-1 text-black"
                  >
                    Layers
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoreView('components')}
                    className="flex-1 rounded-lg py-1 text-neutral-400 hover:text-white"
                  >
                    + Components
                  </button>
                </div>
                <LayerTree
                  node={doc.root}
                  depth={0}
                  selectedId={selectedId}
                  dragState={dragState}
                  onSelect={setSelectedId}
                  onToggleHidden={(id) => {
                    commitRoot(
                      updateNodeById(doc.root, id, (n) => ({ ...n, hidden: !n.hidden }))
                    );
                  }}
                  onDragStart={handleCanvasDragStart}
                  onDragOver={handleCanvasDragOver}
                  onDrop={handleCanvasDrop}
                  onDragEnd={handleCanvasDragEnd}
                />
              </div>
            ) : storeView === 'components' ? (
              <div className="space-y-4">
                <div className="flex gap-1 rounded-xl border border-neutral-800 bg-[#121212] p-1 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setStoreView('layers')}
                    className="flex-1 rounded-lg py-1 text-neutral-400 hover:text-white"
                  >
                    Layers
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoreView('components')}
                    className="flex-1 rounded-lg bg-white py-1 text-black"
                  >
                    + Components
                  </button>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Drag onto the canvas or click to insert into the selected section.
                </p>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                    Section Presets
                  </div>
                  {WIDGET_PRESETS.map((preset) => (
                    <div
                      key={preset.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'copy';
                        e.dataTransfer.setData('text/plain', preset.id);
                        setDraggingPalette({ kind: 'preset', key: preset.id });
                      }}
                      onDragEnd={handleCanvasDragEnd}
                      onClick={() => handleInsertFromPalette('preset', preset.id)}
                      className="flex cursor-grab items-center gap-2 rounded-xl border border-neutral-800 bg-[#121212] p-2.5 text-left transition hover:border-neutral-600 hover:bg-[#181818] active:cursor-grabbing"
                    >
                      <GripVertical className="h-3.5 w-3.5 shrink-0 text-neutral-600" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-white">
                          {preset.name}
                        </div>
                        <div className="truncate text-[10px] text-neutral-500">
                          {preset.description}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                    Primitives
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {listRegisteredComponents().map((meta) => (
                      <div
                        key={meta.name}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'copy';
                          e.dataTransfer.setData('text/plain', meta.name);
                          setDraggingPalette({ kind: 'component', key: meta.name });
                        }}
                        onDragEnd={handleCanvasDragEnd}
                        onClick={() => handleInsertFromPalette('component', meta.name)}
                        className="flex cursor-grab items-center gap-1.5 rounded-lg border border-neutral-800 bg-[#121212] px-2.5 py-2 text-[11px] font-medium text-neutral-200 transition hover:border-neutral-600 hover:bg-[#181818] hover:text-white active:cursor-grabbing"
                      >
                        <GripVertical className="h-3 w-3 shrink-0 text-neutral-600" />
                        <span className="truncate">{meta.displayName}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-neutral-400">
                    Persisted History
                  </span>
                  <button
                    type="button"
                    onClick={() => void refreshSnapshots()}
                    className="text-[11px] font-medium text-white hover:underline"
                  >
                    Refresh
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-neutral-400">
                  Stores up to 20 snapshots: the latest save per session and every AI agent edit for instant rollback.
                </p>
                {snapshots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-neutral-800 bg-[#121212] p-4 text-center text-[11px] text-neutral-500">
                    No persisted snapshots yet. Click Publish or apply an AI edit.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {snapshots.map((snap) => {
                      const isAi = snap.source === 'ai';
                      const isCurrentSession = snap.sessionId === sessionId;
                      return (
                        <div
                          key={snap.id}
                          className="rounded-xl border border-neutral-800 bg-[#121212] p-2.5 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                isAi
                                  ? 'bg-white/10 text-white'
                                  : 'bg-emerald-500/15 text-emerald-300'
                              }`}
                            >
                              {isAi ? 'AI Edit' : 'Session Save'}
                            </span>
                            <span className="text-[10px] text-neutral-500">
                              {new Date(snap.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <div className="mt-1.5 font-medium text-white">{snap.summary}</div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-[10px] text-neutral-500">
                              {isCurrentSession ? 'Current session' : snap.sessionId.slice(0, 12)}
                            </span>
                            <button
                              type="button"
                              disabled={restoringId === snap.id}
                              onClick={() => void handleRestoreSnapshot(snap.id)}
                              className="flex items-center gap-1 rounded-md border border-neutral-700 bg-[#1A1A1A] px-2 py-1 text-[10px] font-semibold text-neutral-200 transition hover:border-neutral-500 hover:text-white disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              {restoringId === snap.id ? 'Rolling back...' : 'Rollback'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom-Left AI Assistant Textfield */}
          <div className="border-t border-neutral-800/80 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-300">
                <Sparkles className="h-3 w-3 text-neutral-400" />
                AI Assistant
              </span>
              {aiLoading && (
                <span className="text-[10px] text-neutral-500">Applying...</span>
              )}
            </div>
            {aiHistory.length > 0 && (
              <div
                className="mb-2 truncate rounded-md border border-neutral-800/80 bg-[#121212] px-2 py-1 text-[10px] text-neutral-400"
                title={aiHistory[0].summary}
              >
                {aiHistory[0].summary}
              </div>
            )}
            <div className="rounded-xl border border-neutral-800 bg-[#141414] p-2.5 focus-within:border-white/40">
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleAiEdit();
                  }
                }}
                placeholder="Ask AI to edit page..."
                disabled={aiLoading}
                className="w-full resize-none bg-transparent text-xs leading-relaxed text-white placeholder:text-neutral-600 focus:outline-none disabled:opacity-50"
              />
              <div className="mt-1.5 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => void handleAiEdit()}
                  disabled={aiLoading || !aiPrompt.trim()}
                  title="Apply AI Edit"
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-white text-black transition hover:bg-neutral-200 disabled:opacity-30"
                >
                  <Send className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {leftTab === 'backend' ? (
          <main className="flex-1 overflow-auto bg-[#070707] p-6">
            {!catalog ? (
              <div className="mx-auto max-w-5xl rounded-2xl border border-dashed border-neutral-800 bg-[#0F0F0F] p-8 text-center text-xs text-neutral-500">
                Loading backend data...
              </div>
            ) : backendTab === 'products' ? (
              <div className="mx-auto max-w-5xl space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-white">Products</h2>
                    <p className="text-xs text-neutral-500">
                      Manage your store catalog, pricing, and inventory.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddProduct((v) => !v)}
                    className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Product
                  </button>
                </div>

                {showAddProduct && (
                  <div className="grid grid-cols-1 gap-3 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4 sm:grid-cols-4">
                    <input
                      type="text"
                      value={newProductTitle}
                      onChange={(e) => setNewProductTitle(e.target.value)}
                      placeholder="Product title"
                      className="rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none sm:col-span-2"
                    />
                    <input
                      type="number"
                      value={newProductPrice}
                      onChange={(e) => setNewProductPrice(e.target.value)}
                      placeholder="Price"
                      className="rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <select
                        value={newProductCategory}
                        onChange={(e) => setNewProductCategory(e.target.value)}
                        className="min-w-0 flex-1 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                      >
                        {catalog.categories.map((cat) => (
                          <option key={cat.id} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddProduct}
                        disabled={!newProductTitle.trim()}
                        className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-40"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}

                <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-[#0F0F0F]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-neutral-800 bg-[#121212] text-[11px] font-semibold text-neutral-400">
                      <tr>
                        <th className="px-4 py-3">Product</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Price</th>
                        <th className="px-4 py-3">Stock</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/80">
                      {catalog.products.map((product) => {
                        const isEditing = editingProductId === product.id;
                        return (
                          <tr key={product.id} className="hover:bg-[#141414]/60">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <img
                                  src={product.image}
                                  alt={product.title}
                                  className="h-9 w-9 rounded-lg border border-neutral-800 object-cover"
                                />
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={product.title}
                                    onChange={(e) =>
                                      handleUpdateProduct(product.id, { title: e.target.value })
                                    }
                                    className="rounded-md border border-neutral-700 bg-[#141414] px-2 py-1 text-xs text-white focus:outline-none"
                                  />
                                ) : (
                                  <span className="font-semibold text-white">{product.title}</span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-neutral-300">
                              {isEditing ? (
                                <select
                                  value={product.category}
                                  onChange={(e) =>
                                    handleUpdateProduct(product.id, { category: e.target.value })
                                  }
                                  className="rounded-md border border-neutral-700 bg-[#141414] px-2 py-1 text-xs text-white focus:outline-none"
                                >
                                  {catalog.categories.map((cat) => (
                                    <option key={cat.id} value={cat.name}>
                                      {cat.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                product.category
                              )}
                            </td>
                            <td className="px-4 py-3 text-neutral-200">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={product.price}
                                  onChange={(e) =>
                                    handleUpdateProduct(product.id, {
                                      price: Number.parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-20 rounded-md border border-neutral-700 bg-[#141414] px-2 py-1 text-xs text-white focus:outline-none"
                                />
                              ) : (
                                `${catalog.payments.currency} ${product.price.toFixed(2)}`
                              )}
                            </td>
                            <td className="px-4 py-3 text-neutral-300">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={product.stock}
                                  onChange={(e) =>
                                    handleUpdateProduct(product.id, {
                                      stock: Number.parseInt(e.target.value, 10) || 0,
                                    })
                                  }
                                  className="w-16 rounded-md border border-neutral-700 bg-[#141414] px-2 py-1 text-xs text-white focus:outline-none"
                                />
                              ) : (
                                product.stock
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateProduct(product.id, { active: !product.active })
                                }
                                className={`rounded-md px-2 py-1 text-[10px] font-semibold ${
                                  product.active
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-neutral-800 text-neutral-400'
                                }`}
                              >
                                {product.active ? 'Active' : 'Draft'}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingProductId(isEditing ? null : product.id)
                                  }
                                  className="rounded-md border border-neutral-800 bg-[#141414] px-2 py-1 text-[11px] font-medium text-neutral-300 transition hover:border-neutral-700 hover:text-white"
                                >
                                  {isEditing ? 'Done' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(product.id)}
                                  title="Delete product"
                                  className="rounded-md p-1.5 text-neutral-500 transition hover:bg-red-950/60 hover:text-red-300"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : backendTab === 'categories' ? (
              <div className="mx-auto max-w-3xl space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-white">Categories</h2>
                  <p className="text-xs text-neutral-500">
                    Organize your products into storefront collections.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    placeholder="New category name..."
                    className="min-w-0 flex-1 rounded-xl border border-neutral-800 bg-[#121212] px-3.5 py-2 text-xs text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    disabled={!newCategoryName.trim()}
                    className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Category
                  </button>
                </div>
                <div className="space-y-2">
                  {catalog.categories.map((cat) => {
                    const count = catalog.products.filter((p) => p.category === cat.name).length;
                    return (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between rounded-2xl border border-neutral-800 bg-[#0F0F0F] px-4 py-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-white">{cat.name}</div>
                          <div className="text-[11px] text-neutral-500">
                            /{cat.slug} · {count} {count === 1 ? 'product' : 'products'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat.id)}
                          title="Delete category"
                          className="rounded-md p-1.5 text-neutral-500 transition hover:bg-red-950/60 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : backendTab === 'orders' ? (
              <div className="mx-auto max-w-5xl space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-white">Orders</h2>
                  <p className="text-xs text-neutral-500">
                    Track customer orders and update fulfillment status.
                  </p>
                </div>
                <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-[#0F0F0F]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-neutral-800 bg-[#121212] text-[11px] font-semibold text-neutral-400">
                      <tr>
                        <th className="px-4 py-3">Order</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Items</th>
                        <th className="px-4 py-3">Total</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/80">
                      {catalog.orders.map((order) => (
                        <tr key={order.id} className="hover:bg-[#141414]/60">
                          <td className="px-4 py-3 font-semibold text-white">
                            {order.orderNumber}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-white">{order.customer}</div>
                            <div className="text-[11px] text-neutral-500">{order.email}</div>
                          </td>
                          <td className="px-4 py-3 text-neutral-300">{order.itemsCount}</td>
                          <td className="px-4 py-3 font-medium text-white">
                            {catalog.payments.currency} {order.total.toFixed(2)}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={order.status}
                              onChange={(e) =>
                                handleUpdateOrderStatus(
                                  order.id,
                                  e.target.value as CatalogOrder['status']
                                )
                              }
                              className="rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                            >
                              <option value="pending">Pending</option>
                              <option value="paid">Paid</option>
                              <option value="shipped">Shipped</option>
                              <option value="fulfilled">Fulfilled</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : backendTab === 'payments' ? (
              <div className="mx-auto max-w-2xl space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-white">Payments</h2>
                  <p className="text-xs text-neutral-500">
                    Configure store currency, tax rate, and payment providers.
                  </p>
                </div>
                <div className="space-y-4 rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-5 text-xs">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
                        Currency
                      </label>
                      <select
                        value={catalog.payments.currency}
                        onChange={(e) => handleUpdatePayments({ currency: e.target.value })}
                        className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                      >
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="GBP">GBP (£)</option>
                        <option value="INR">INR (₹)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
                        Tax Rate (%)
                      </label>
                      <input
                        type="number"
                        value={catalog.payments.taxRate}
                        onChange={(e) =>
                          handleUpdatePayments({
                            taxRate: Number.parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-neutral-800 pt-4">
                    {(
                      [
                        ['stripeEnabled', 'Stripe Checkout', 'Accept cards, Apple Pay, and Google Pay'],
                        ['paypalEnabled', 'PayPal', 'Enable express PayPal checkout'],
                        ['codEnabled', 'Cash on Delivery', 'Collect payment upon delivery'],
                      ] as const
                    ).map(([key, title, desc]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between rounded-xl border border-neutral-800 bg-[#141414] px-4 py-3"
                      >
                        <div>
                          <div className="font-semibold text-white">{title}</div>
                          <div className="text-[11px] text-neutral-500">{desc}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdatePayments({ [key]: !catalog.payments[key] })
                          }
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                            catalog.payments[key]
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-neutral-800 text-neutral-400'
                          }`}
                        >
                          {catalog.payments[key] ? 'Enabled' : 'Disabled'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-white">Marketing</h2>
                  <p className="text-xs text-neutral-500">
                    Manage discount codes and free shipping promotions.
                  </p>
                </div>
                <div className="rounded-2xl border border-neutral-800 bg-[#0F0F0F] p-4 text-xs">
                  <label className="mb-1.5 block text-[11px] font-medium text-neutral-400">
                    Free Shipping Threshold ({catalog.payments.currency})
                  </label>
                  <input
                    type="number"
                    value={catalog.marketing.freeShippingThreshold}
                    onChange={(e) =>
                      handleUpdateMarketing({
                        freeShippingThreshold: Number.parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-48 rounded-lg border border-neutral-800 bg-[#141414] px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newDiscountCode}
                    onChange={(e) => setNewDiscountCode(e.target.value)}
                    placeholder="Promo code (e.g. SAVE15)"
                    className="min-w-0 flex-1 rounded-xl border border-neutral-800 bg-[#121212] px-3.5 py-2 text-xs uppercase text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                  />
                  <input
                    type="number"
                    value={newDiscountPercent}
                    onChange={(e) => setNewDiscountPercent(e.target.value)}
                    placeholder="% off"
                    className="w-24 rounded-xl border border-neutral-800 bg-[#121212] px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddDiscount}
                    disabled={!newDiscountCode.trim()}
                    className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Code
                  </button>
                </div>
                <div className="space-y-2">
                  {catalog.marketing.discounts.map((disc) => (
                    <div
                      key={disc.id}
                      className="flex items-center justify-between rounded-2xl border border-neutral-800 bg-[#0F0F0F] px-4 py-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-white">{disc.code}</div>
                        <div className="text-[11px] text-neutral-500">
                          {disc.percentOff}% off entire order
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleDiscount(disc.id)}
                          className={`rounded-md px-2.5 py-1 text-[10px] font-semibold ${
                            disc.active
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-neutral-800 text-neutral-400'
                          }`}
                        >
                          {disc.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDiscount(disc.id)}
                          title="Delete code"
                          className="rounded-md p-1.5 text-neutral-500 transition hover:bg-red-950/60 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>
        ) : (
          <>
            {/* Center Canvas */}
            <main className="relative flex-1 overflow-auto bg-black p-6 pb-20">
          <div
            className="mx-auto min-h-full overflow-hidden rounded-lg bg-white shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_20px_50px_rgba(0,0,0,0.85)] transition-all"
            style={{ width: VIEWPORT_WIDTHS[viewport] }}
          >
            <NodeRenderer
              node={doc.root}
              editable
              selectedId={selectedId}
              onSelect={setSelectedId}
              dragState={dragState}
              recentlyMovedId={recentlyMovedId}
              onNodeDragStart={handleCanvasDragStart}
              onNodeDragOver={handleCanvasDragOver}
              onNodeDrop={handleCanvasDrop}
              onNodeDragEnd={handleCanvasDragEnd}
            />
          </div>

          {/* Floating Pill Toolbar */}
          <div className="sticky bottom-4 z-20 mx-auto mt-6 flex w-fit items-center gap-1 rounded-2xl border border-neutral-800 bg-[#111111]/95 px-2.5 py-1.5 text-white shadow-[0_12px_32px_rgba(0,0,0,0.75)] backdrop-blur">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!history.length}
              title="Undo"
              className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-800 hover:text-white disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!future.length}
              title="Redo"
              className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-800 hover:text-white disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 h-4 w-px bg-neutral-800" />

            {(
              [
                ['desktop', Monitor],
                ['tablet', Tablet],
                ['mobile', Smartphone],
              ] as const
            ).map(([vp, Icon]) => (
              <button
                key={vp}
                type="button"
                onClick={() => setViewport(vp)}
                title={`${vp} viewport`}
                className={`rounded-lg p-1.5 transition ${
                  viewport === vp
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}

            <div className="mx-1 h-4 w-px bg-neutral-800" />

            <span className="px-2 text-[11px] font-medium text-neutral-400">
              {VIEWPORT_LABELS[viewport]}
            </span>
          </div>
        </main>

        {/* Right Inspector */}
        <aside className="flex w-76 shrink-0 flex-col border-l border-neutral-800/90 bg-[#0A0A0A]">
          <div className="flex items-center justify-between border-b border-neutral-800/80 px-4 py-3">
            <span className="truncate text-xs font-semibold text-white">
              {selectedNode ? selectedNode.label || selectedMeta?.displayName || selectedNode.type : 'Inspector'}
            </span>
            {selectedNode && selectedNode.id !== doc.root.id && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  title="Move Up"
                  onClick={() => commitRoot(moveNodeRelative(doc.root, selectedNode.id, 'up'))}
                  className="rounded-md p-1 text-neutral-500 transition hover:bg-[#141414] hover:text-white"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Move Down"
                  onClick={() => commitRoot(moveNodeRelative(doc.root, selectedNode.id, 'down'))}
                  className="rounded-md p-1 text-neutral-500 transition hover:bg-[#141414] hover:text-white"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Duplicate"
                  onClick={() => handleDuplicateNode(selectedNode.id)}
                  className="rounded-md p-1 text-neutral-500 transition hover:bg-[#141414] hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete"
                  onClick={() => handleDeleteNode(selectedNode.id)}
                  className="rounded-md p-1 text-red-400 transition hover:bg-red-950/50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
            {selectedNode && selectedMeta ? (
              <>
                {/* Selector / Layer Identity */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-neutral-300">Selector</span>
                    <span className="rounded bg-[#141414] px-1.5 py-0.5 text-[10px] font-medium text-neutral-400">
                      {selectedNode.type}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 focus-within:border-white/40">
                    <Code2 className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                    <input
                      type="text"
                      value={selectedNode.label ?? ''}
                      placeholder={selectedMeta.displayName}
                      onChange={(e) => {
                        const nextLabel = e.target.value;
                        commitRoot(
                          updateNodeById(doc.root, selectedNode.id, (n) => ({
                            ...n,
                            label: nextLabel,
                          }))
                        );
                      }}
                      className="w-full bg-transparent text-xs text-white placeholder:text-neutral-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Visual Spacing Box Model Preview + Inputs */}
                <div className="space-y-3 border-t border-neutral-800/80 pt-4">
                  <div className="text-[11px] font-semibold text-neutral-300">Spacing</div>
                  <div className="rounded-xl border border-dashed border-neutral-700 bg-[#111111] p-2.5 text-center">
                    <div className="mb-1 text-[10px] font-medium text-neutral-500">
                      Margin: {selectedNode.styles?.margin || '0'}
                    </div>
                    <div className="rounded-lg border border-neutral-700 bg-[#1A1A1A] p-2.5">
                      <div className="text-[10px] font-medium text-neutral-200">
                        Padding: {selectedNode.styles?.padding || 'Auto'}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 focus-within:border-white/40">
                      <input
                        type="text"
                        placeholder="0"
                        value={String(selectedNode.styles?.padding ?? '')}
                        onChange={(e) => handleUpdateStyle('padding', e.target.value)}
                        className="w-full bg-transparent text-xs text-white placeholder:text-neutral-600 focus:outline-none"
                      />
                      <span className="ml-1 shrink-0 text-[10px] font-medium text-neutral-500">
                        Pad
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 focus-within:border-white/40">
                      <input
                        type="text"
                        placeholder="0"
                        value={String(selectedNode.styles?.margin ?? '')}
                        onChange={(e) => handleUpdateStyle('margin', e.target.value)}
                        className="w-full bg-transparent text-xs text-white placeholder:text-neutral-600 focus:outline-none"
                      />
                      <span className="ml-1 shrink-0 text-[10px] font-medium text-neutral-500">
                        Mar
                      </span>
                    </div>
                  </div>
                </div>

                {/* Size & Appearance */}
                <div className="space-y-3 border-t border-neutral-800/80 pt-4">
                  <div className="text-[11px] font-semibold text-neutral-300">Size &amp; Appearance</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 focus-within:border-white/40">
                      <input
                        type="text"
                        placeholder="Auto"
                        value={String(selectedNode.styles?.width ?? '')}
                        onChange={(e) => handleUpdateStyle('width', e.target.value)}
                        className="w-full bg-transparent text-xs text-white placeholder:text-neutral-600 focus:outline-none"
                      />
                      <span className="ml-1 shrink-0 text-[10px] font-medium text-neutral-500">
                        Width
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 focus-within:border-white/40">
                      <input
                        type="text"
                        placeholder="0px"
                        value={String(selectedNode.styles?.borderRadius ?? '')}
                        onChange={(e) => handleUpdateStyle('borderRadius', e.target.value)}
                        className="w-full bg-transparent text-xs text-white placeholder:text-neutral-600 focus:outline-none"
                      />
                      <span className="ml-1 shrink-0 text-[10px] font-medium text-neutral-500">
                        Radius
                      </span>
                    </div>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-neutral-400">Border</span>
                    <input
                      type="text"
                      placeholder="e.g. 1px solid #262626"
                      value={String(selectedNode.styles?.border ?? '')}
                      onChange={(e) => handleUpdateStyle('border', e.target.value)}
                      className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-neutral-400">Background</span>
                      <input
                        type="text"
                        placeholder="#000000"
                        value={String(selectedNode.styles?.backgroundColor ?? '')}
                        onChange={(e) => handleUpdateStyle('backgroundColor', e.target.value)}
                        className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-neutral-400">Text Color</span>
                      <input
                        type="text"
                        placeholder="#ffffff"
                        value={String(selectedNode.styles?.color ?? '')}
                        onChange={(e) => handleUpdateStyle('color', e.target.value)}
                        className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                      />
                    </label>
                  </div>
                </div>

                {/* Component Props */}
                <div className="space-y-3 border-t border-neutral-800/80 pt-4">
                  <div className="text-[11px] font-semibold text-neutral-300">Component Props</div>
                  {Object.entries(selectedMeta.props)
                    .filter(([propKey]) => propKey !== 'href' && propKey !== 'openInNewTab')
                    .map(([propKey, spec]) => {
                    const val = selectedNode.props[propKey];
                    const label = spec.displayName || propKey;
                    if (spec.type === 'boolean') {
                      return (
                        <label key={propKey} className="flex items-center justify-between gap-2 py-0.5">
                          <span className="text-neutral-300">{label}</span>
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) => handleUpdateProp(propKey, e.target.checked)}
                            className="h-4 w-4 rounded accent-white"
                          />
                        </label>
                      );
                    }
                    if (spec.type === 'choice') {
                      return (
                        <label key={propKey} className="block space-y-1">
                          <span className="text-[11px] font-medium text-neutral-400">{label}</span>
                          <select
                            value={String(val ?? spec.defaultValue ?? '')}
                            onChange={(e) => handleUpdateProp(propKey, e.target.value)}
                            className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-white focus:border-white/40 focus:outline-none"
                          >
                            {spec.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    }
                    if (spec.type === 'color') {
                      return (
                        <label key={propKey} className="flex items-center justify-between gap-2">
                          <span className="text-neutral-300">{label}</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={String(val ?? spec.defaultValue ?? '#000000')}
                              onChange={(e) => handleUpdateProp(propKey, e.target.value)}
                              className="h-7 w-7 cursor-pointer rounded-md border border-neutral-800 bg-[#141414] p-0.5"
                            />
                            <input
                              type="text"
                              value={String(val ?? '')}
                              onChange={(e) => handleUpdateProp(propKey, e.target.value)}
                              className="w-20 rounded-lg border border-neutral-800 bg-[#141414] px-2 py-1 text-white focus:border-white/40 focus:outline-none"
                            />
                          </div>
                        </label>
                      );
                    }
                    if (spec.type === 'number') {
                      return (
                        <label key={propKey} className="block space-y-1">
                          <span className="text-[11px] font-medium text-neutral-400">{label}</span>
                          <input
                            type="number"
                            min={spec.min}
                            max={spec.max}
                            value={Number(val ?? spec.defaultValue ?? 0)}
                            onChange={(e) => handleUpdateProp(propKey, Number(e.target.value))}
                            className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-white focus:border-white/40 focus:outline-none"
                          />
                        </label>
                      );
                    }
                    return (
                      <label key={propKey} className="block space-y-1">
                        <span className="text-[11px] font-medium text-neutral-400">{label}</span>
                        <input
                          type="text"
                          value={String(val ?? '')}
                          onChange={(e) => handleUpdateProp(propKey, e.target.value)}
                          className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-white focus:border-white/40 focus:outline-none"
                        />
                      </label>
                    );
                  })}
                </div>

                {/* Universal Link Option (Text, Heading, Image, Badge, Button, Containers) */}
                {selectedNode.id !== doc.root.id &&
                  selectedNode.type !== 'TextField' &&
                  selectedNode.type !== 'ProductGrid' &&
                  selectedNode.type !== 'StoreFooter' && (
                    <div className="space-y-2.5 border-t border-neutral-800/80 pt-4">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-300">
                          <Link2 className="h-3.5 w-3.5 text-neutral-400" />
                          Link
                        </span>
                        {Boolean(selectedNode.props.href) && (
                          <button
                            type="button"
                            onClick={() => {
                              handleUpdateProp('href', '');
                              handleUpdateProp('openInNewTab', false);
                            }}
                            className="text-[10px] text-neutral-500 hover:text-red-300"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="/store/demo-store/blog or https://..."
                        value={String(selectedNode.props.href ?? '')}
                        onChange={(e) => handleUpdateProp('href', e.target.value)}
                        className="w-full rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1.5 text-white placeholder:text-neutral-600 focus:border-white/40 focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: 'Home', url: `/store/${doc.storeSlug}` },
                          { label: 'Blog', url: `/store/${doc.storeSlug}/blog` },
                          { label: '#products', url: '#products' },
                          ...displayedPages
                            .filter((p) => p.pageSlug !== 'home')
                            .slice(0, 3)
                            .map((p) => ({
                              label: `/${p.pageSlug}`,
                              url: `/store/${doc.storeSlug}/${p.pageSlug}`,
                            })),
                        ].map((quick) => (
                          <button
                            key={quick.label}
                            type="button"
                            onClick={() => handleUpdateProp('href', quick.url)}
                            className="rounded-md border border-neutral-800 bg-[#141414] px-2 py-0.5 text-[10px] text-neutral-300 hover:border-neutral-600 hover:text-white"
                          >
                            {quick.label}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] text-neutral-400">Open in new tab</span>
                        <input
                          type="checkbox"
                          checked={Boolean(selectedNode.props.openInNewTab)}
                          onChange={(e) => handleUpdateProp('openInNewTab', e.target.checked)}
                          className="h-3.5 w-3.5 rounded accent-white"
                        />
                      </label>
                    </div>
                  )}
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-neutral-800 bg-[#121212] p-4 text-center text-neutral-500">
                Select an element on the canvas to edit its properties.
              </div>
            )}
          </div>
        </aside>
          </>
        )}
      </div>

      <ImportStyleModal
        open={showImportModal}
        initialStyle={extractTemplateStyleJson(doc.root)}
        onClose={() => setShowImportModal(false)}
        onImport={(parsed) => void handleImportTemplateOrStyle(parsed)}
      />
    </div>
  );
}

function LayerTree({
  node,
  depth,
  selectedId,
  dragState,
  onSelect,
  onToggleHidden,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  node: BuilderNode;
  depth: number;
  selectedId: string;
  dragState: CanvasDragState;
  onSelect: (id: string) => void;
  onToggleHidden: (id: string) => void;
  onDragStart: (id: string, e: React.DragEvent) => void;
  onDragOver: (targetId: string, acceptsChildren: boolean, e: React.DragEvent) => void;
  onDrop: (targetId: string, acceptsChildren: boolean, e: React.DragEvent) => void;
  onDragEnd: () => void;
}) {
  const isSelected = node.id === selectedId;
  const isRoot = node.id === 'root_page';
  const meta = getRegisteredComponent(node.type);
  const acceptsChildren = Boolean(meta?.acceptsChildren && !meta?.isRepeater);
  const isDragging = dragState.draggingId === node.id;
  const isDropTarget = dragState.targetId === node.id;
  const dropPos = isDropTarget ? dragState.position : null;

  return (
    <div>
      <div
        draggable={!isRoot}
        onDragStart={(e) => {
          if (isRoot) return;
          e.stopPropagation();
          onDragStart(node.id, e);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDragOver(node.id, acceptsChildren, e);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDrop(node.id, acceptsChildren, e);
        }}
        onDragEnd={(e) => {
          e.stopPropagation();
          onDragEnd();
        }}
        onClick={() => onSelect(node.id)}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        className={`flex cursor-pointer items-center justify-between rounded-lg py-1.5 pr-2 text-xs transition-all duration-150 ${
          isDragging ? 'opacity-40' : 'opacity-100'
        } ${
          dropPos === 'before'
            ? 'border-t-2 border-blue-500'
            : dropPos === 'after'
              ? 'border-b-2 border-blue-500'
              : dropPos === 'inside'
                ? 'ring-1 ring-emerald-400 bg-emerald-500/10'
                : ''
        } ${
          isSelected
            ? 'bg-white text-black font-semibold'
            : 'text-neutral-400 hover:bg-[#141414] hover:text-white'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {!isRoot && <GripVertical className="h-3 w-3 shrink-0 opacity-45" />}
          <span className="truncate">{node.label || node.type}</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleHidden(node.id);
          }}
          className={isSelected ? 'text-neutral-700 hover:text-black' : 'text-neutral-500 hover:text-white'}
        >
          {node.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
        </button>
      </div>
      {node.children?.map((child) => (
        <LayerTree
          key={child.id}
          node={child}
          depth={depth + 1}
          selectedId={selectedId}
          dragState={dragState}
          onSelect={onSelect}
          onToggleHidden={onToggleHidden}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDrop={onDrop}
          onDragEnd={onDragEnd}
        />
      ))}
    </div>
  );
}
