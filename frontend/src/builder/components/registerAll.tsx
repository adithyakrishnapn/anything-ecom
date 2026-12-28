'use client';

import React, { useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowRight,
  Heart,
  Mail,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { registerComponent } from '../registry';
import { useStoreCatalogContext } from '../storeContext';
import { trackGa4Event } from '@/lib/analytics/ga4';

let registered = false;

interface SampleProduct {
  id: string;
  title: string;
  price: number;
  category: string;
  image: string;
}

const SAMPLE_PRODUCTS: SampleProduct[] = [
  {
    id: 'prod_1',
    title: 'Heavyweight Organic Hoodie',
    price: 98,
    category: 'Apparel',
    image:
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'prod_2',
    title: 'Merino Knit Crewneck',
    price: 124,
    category: 'Knitwear',
    image:
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'prod_3',
    title: 'Canvas Everyday Tote',
    price: 54,
    category: 'Accessories',
    image:
      'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80',
  },
];

function EmptyDropHint({ label }: { label: string }) {
  return (
    <div
      style={{
        border: '1px dashed #cbd5e1',
        borderRadius: '6px',
        padding: '12px',
        fontSize: '0.75rem',
        color: '#94a3b8',
        textAlign: 'center',
        width: '100%',
      }}
    >
      Empty {label} — select &amp; insert widgets
    </div>
  );
}

function Section({
  maxWidth = '1200px',
  style,
  children,
}: {
  maxWidth?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <section style={{ width: '100%', ...style }}>
      <div style={{ maxWidth, margin: '0 auto', width: '100%' }}>
        {React.Children.count(children) > 0 ? children : <EmptyDropHint label="Section" />}
      </div>
    </section>
  );
}

function Container({
  maxWidth = '1200px',
  centered = true,
  style,
  children,
}: {
  maxWidth?: string;
  centered?: boolean;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        width: '100%',
        maxWidth,
        margin: centered ? '0 auto' : undefined,
        ...style,
      }}
    >
      {React.Children.count(children) > 0 ? children : <EmptyDropHint label="Container" />}
    </div>
  );
}

function Row({
  gap = 16,
  alignItems = 'center',
  justifyContent = 'flex-start',
  wrap = true,
  style,
  children,
}: {
  gap?: number;
  alignItems?: 'flex-start' | 'center' | 'flex-end' | 'stretch';
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';
  wrap?: boolean;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        flexWrap: wrap ? 'wrap' : 'nowrap',
        gap: `${gap}px`,
        alignItems,
        justifyContent,
        width: '100%',
        ...style,
      }}
    >
      {React.Children.count(children) > 0 ? children : <EmptyDropHint label="Row" />}
    </div>
  );
}

function Column({
  gap = 12,
  alignItems = 'stretch',
  justifyContent = 'flex-start',
  flex = '1',
  style,
  children,
}: {
  gap?: number;
  alignItems?: 'flex-start' | 'center' | 'flex-end' | 'stretch';
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between';
  flex?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: `${gap}px`,
        alignItems,
        justifyContent,
        flex,
        minWidth: '240px',
        ...style,
      }}
    >
      {React.Children.count(children) > 0 ? children : <EmptyDropHint label="Column" />}
    </div>
  );
}

function Stack({
  minHeight = 200,
  alignItems = 'center',
  justifyContent = 'center',
  style,
  children,
}: {
  minHeight?: number;
  alignItems?: 'flex-start' | 'center' | 'flex-end';
  justifyContent?: 'flex-start' | 'center' | 'flex-end';
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        minHeight: `${minHeight}px`,
        alignItems,
        justifyContent,
        width: '100%',
        overflow: 'hidden',
        ...style,
      }}
    >
      {React.Children.count(children) > 0 ? children : <EmptyDropHint label="Stack" />}
    </div>
  );
}

function Grid({
  columns = 2,
  gap = 20,
  style,
  children,
}: {
  columns?: number;
  gap?: number;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${Math.max(1, Number(columns) || 2)}, minmax(0, 1fr))`,
        gap: `${gap}px`,
        width: '100%',
        ...style,
      }}
    >
      {React.Children.count(children) > 0 ? children : <EmptyDropHint label="Grid" />}
    </div>
  );
}

function wrapOptionalLink(
  content: ReactNode,
  href?: string,
  openInNewTab?: boolean,
  underline = false
): ReactNode {
  const cleanHref = typeof href === 'string' ? href.trim() : '';
  if (!cleanHref) return content;
  return (
    <a
      href={cleanHref}
      target={openInNewTab ? '_blank' : undefined}
      rel={openInNewTab ? 'noopener noreferrer' : undefined}
      style={{
        color: 'inherit',
        textDecoration: underline ? 'underline' : 'none',
        cursor: 'pointer',
      }}
    >
      {content}
    </a>
  );
}

function Heading({
  text = 'Heading',
  level = 'h2',
  align = 'left',
  color,
  fontSize,
  href,
  openInNewTab,
  style,
}: {
  text?: string;
  level?: 'h1' | 'h2' | 'h3';
  align?: 'left' | 'center' | 'right';
  color?: string;
  fontSize?: number;
  href?: string;
  openInNewTab?: boolean;
  style?: CSSProperties;
}) {
  const sizes: Record<string, string> = {
    h1: '2.5rem',
    h2: '1.75rem',
    h3: '1.25rem',
  };
  const Tag = level;
  return (
    <Tag
      style={{
        fontSize: fontSize ? `${fontSize}px` : sizes[level] ?? '1.75rem',
        fontWeight: 800,
        letterSpacing: '-0.025em',
        lineHeight: 1.15,
        textAlign: align,
        color,
        margin: 0,
        ...style,
      }}
    >
      {wrapOptionalLink(text, href, openInNewTab, false)}
    </Tag>
  );
}

function TextBlock({
  text = 'Paragraph text',
  align = 'left',
  color,
  fontSize = 16,
  href,
  openInNewTab,
  style,
}: {
  text?: string;
  align?: 'left' | 'center' | 'right';
  color?: string;
  fontSize?: number;
  href?: string;
  openInNewTab?: boolean;
  style?: CSSProperties;
}) {
  return (
    <p
      style={{
        fontSize: `${fontSize}px`,
        lineHeight: 1.6,
        textAlign: align,
        color,
        margin: 0,
        ...style,
      }}
    >
      {wrapOptionalLink(text, href, openInNewTab, false)}
    </p>
  );
}

function Badge({
  text = 'NEW COLLECTION',
  bgColor = '#e2e8f0',
  textColor = '#0f172a',
  borderRadius = 9999,
  href,
  openInNewTab,
  style,
}: {
  text?: string;
  bgColor?: string;
  textColor?: string;
  borderRadius?: number;
  href?: string;
  openInNewTab?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span
      style={{
        display: 'inline-block',
        alignSelf: 'flex-start',
        backgroundColor: bgColor,
        color: textColor,
        borderRadius: `${borderRadius}px`,
        padding: '4px 12px',
        fontSize: '0.72rem',
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        ...style,
      }}
    >
      {wrapOptionalLink(text, href, openInNewTab, false)}
    </span>
  );
}

function ActionButton({
  label = 'Shop Now',
  href = '#',
  openInNewTab = false,
  variant = 'solid',
  bgColor = '#0f172a',
  textColor = '#ffffff',
  borderRadius = 8,
  style,
}: {
  label?: string;
  href?: string;
  openInNewTab?: boolean;
  variant?: 'solid' | 'outline';
  bgColor?: string;
  textColor?: string;
  borderRadius?: number;
  style?: CSSProperties;
}) {
  const isOutline = variant === 'outline';
  return (
    <a
      href={href}
      target={openInNewTab ? '_blank' : undefined}
      rel={openInNewTab ? 'noopener noreferrer' : undefined}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'flex-start',
        padding: '11px 22px',
        borderRadius: `${borderRadius}px`,
        fontWeight: 600,
        fontSize: '0.9rem',
        textDecoration: 'none',
        backgroundColor: isOutline ? 'transparent' : bgColor,
        color: isOutline ? bgColor : textColor,
        border: isOutline ? `1.5px solid ${bgColor}` : '1.5px solid transparent',
        cursor: 'pointer',
        ...style,
      }}
    >
      {label}
    </a>
  );
}

function TextField({
  label = '',
  placeholder = 'Enter your email...',
  inputType = 'email',
  defaultValue = '',
  fullWidth = false,
  style,
}: {
  label?: string;
  placeholder?: string;
  inputType?: 'text' | 'email' | 'search' | 'number';
  defaultValue?: string;
  fullWidth?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: fullWidth ? '100%' : 'auto', ...style }}>
      {label && <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>{label}</label>}
      <input
        type={inputType}
        placeholder={placeholder}
        defaultValue={defaultValue}
        style={{
          padding: '10px 14px',
          borderRadius: '8px',
          border: '1px solid #cbd5e1',
          fontSize: '0.9rem',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          minWidth: '220px',
          width: fullWidth ? '100%' : undefined,
        }}
      />
    </div>
  );
}

const ICON_MAP = {
  sparkles: Sparkles,
  'shopping-bag': ShoppingBag,
  truck: Truck,
  'shield-check': ShieldCheck,
  heart: Heart,
  star: Star,
  'arrow-right': ArrowRight,
  search: Search,
  mail: Mail,
} as const;

function IconWidget({
  name = 'sparkles',
  size = 24,
  color = '#0f172a',
  href,
  openInNewTab,
  style,
}: {
  name?: keyof typeof ICON_MAP;
  size?: number;
  color?: string;
  href?: string;
  openInNewTab?: boolean;
  style?: CSSProperties;
}) {
  const IconComp = ICON_MAP[name] ?? Sparkles;
  const iconEl = (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', ...style }}>
      <IconComp size={size} color={color} />
    </span>
  );
  return wrapOptionalLink(iconEl, href, openInNewTab, false);
}

function ImageBlock({
  src = '/template-assets/fashion-hero.jpg',
  alt = 'Storefront visual',
  height = 360,
  objectFit = 'cover',
  objectPosition = 'center',
  borderRadius = 12,
  href,
  openInNewTab,
  style,
}: {
  src?: string;
  alt?: string;
  height?: number;
  objectFit?: 'cover' | 'contain';
  objectPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right';
  borderRadius?: number;
  href?: string;
  openInNewTab?: boolean;
  style?: CSSProperties;
}) {
  const img = (
    <img
      src={src}
      alt={alt}
      style={{
        width: '100%',
        height: `${height}px`,
        objectFit,
        objectPosition,
        borderRadius: `${borderRadius}px`,
        display: 'block',
        ...style,
      }}
    />
  );
  const cleanHref = typeof href === 'string' ? href.trim() : '';
  if (!cleanHref) return img;
  return (
    <a
      href={cleanHref}
      target={openInNewTab ? '_blank' : undefined}
      rel={openInNewTab ? 'noopener noreferrer' : undefined}
      style={{ display: 'block', width: '100%' }}
    >
      {img}
    </a>
  );
}

function AnnouncementBar({
  text = 'Free shipping on orders over $75',
  bgColor = '#0f172a',
  textColor = '#f8fafc',
  href,
  openInNewTab,
  style,
}: {
  text?: string;
  bgColor?: string;
  textColor?: string;
  href?: string;
  openInNewTab?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        backgroundColor: bgColor,
        color: textColor,
        textAlign: 'center',
        padding: '8px 16px',
        fontSize: '0.82rem',
        fontWeight: 500,
        ...style,
      }}
    >
      {wrapOptionalLink(text, href, openInNewTab, false)}
    </div>
  );
}

function StoreNavbar({
  brandName = 'ATELIER',
  linksCsv = 'New Arrivals, Apparel, Accessories',
  ctaLabel = 'Cart (0)',
  style,
  children,
}: {
  brandName?: string;
  linksCsv?: string;
  ctaLabel?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const links = linksCsv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const hasChildren = React.Children.count(children) > 0;
  return (
    <header
      style={{
        borderBottom: '1px solid #e2e8f0',
        padding: '16px 24px',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        ...style,
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        {hasChildren ? (
          children
        ) : (
          <>
            <span
              style={{
                fontWeight: 800,
                fontSize: '1.1rem',
                letterSpacing: '0.08em',
                color: style?.color ?? '#0f172a',
              }}
            >
              {brandName}
            </span>
            <nav
              style={{
                display: 'flex',
                gap: '24px',
                fontSize: '0.9rem',
                color: style?.color ?? '#475569',
              }}
            >
              {links.map((link) => (
                <span key={link} style={{ cursor: 'pointer' }}>
                  {link}
                </span>
              ))}
            </nav>
            <span
              style={{
                padding: '7px 14px',
                borderRadius: '9999px',
                backgroundColor: '#f1f5f9',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#0f172a',
              }}
            >
              {ctaLabel}
            </span>
          </>
        )}
      </div>
    </header>
  );
}

function ProductGrid({
  columns = 3,
  gap = 24,
  showPrice = true,
  showAddToCart = true,
  style,
  renderItem,
}: {
  columns?: number;
  gap?: number;
  showPrice?: boolean;
  showAddToCart?: boolean;
  style?: CSSProperties;
  renderItem?: (dataContext: Record<string, unknown>, index: number) => ReactNode;
}) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const catalogCtx = useStoreCatalogContext();
  const currency = catalogCtx?.currency || 'USD';
  const currencySymbol =
    currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency === 'INR' ? '₹' : '$';
  const activeProducts = catalogCtx?.products?.filter((p) => p.active) ?? [];
  const items = activeProducts.length > 0 ? activeProducts : SAMPLE_PRODUCTS;

  return (
    <div
      id="products"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, Number(columns) || 3))}, minmax(0, 1fr))`,
        gap: `${gap}px`,
        ...style,
      }}
    >
      {renderItem
        ? items.map((product, index) => (
            <React.Fragment key={product.id}>
              {renderItem(
                {
                  product: {
                    ...product,
                    formattedPrice: `${currencySymbol}${product.price.toFixed(2)}`,
                  },
                },
                index
              )}
            </React.Fragment>
          ))
        : items.map((product) => (
        <div
          key={product.id}
          style={{
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            overflow: 'hidden',
            backgroundColor: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <img
            src={product.image}
            alt={product.title}
            style={{ width: '100%', height: '240px', objectFit: 'cover' }}
          />
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
            <span style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
              {product.category}
            </span>
            <div style={{ fontWeight: 600, fontSize: '1rem', color: '#0f172a' }}>{product.title}</div>
            {showPrice && (
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#0f172a' }}>
                {currencySymbol}
                {product.price.toFixed(2)}
              </div>
            )}
            {showAddToCart && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  trackGa4Event('add_to_cart', {
                    currency,
                    value: product.price,
                    items: [
                      {
                        item_id: product.id,
                        item_name: product.title,
                        item_category: product.category,
                        price: product.price,
                        quantity: 1,
                        currency,
                      },
                    ],
                  });
                  setAddedId(product.id);
                  setTimeout(() => setAddedId(null), 1200);
                }}
                style={{
                  marginTop: 'auto',
                  padding: '9px 14px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: addedId === product.id ? '#16a34a' : '#0f172a',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                {addedId === product.id ? 'Added to Cart' : 'Add to Cart'}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function StoreFooter({
  brandName = 'ATELIER',
  tagline = 'Built with our multi-tenant storefront builder.',
  copyright = '© 2026 Atelier Commerce.',
  style,
}: {
  brandName?: string;
  tagline?: string;
  copyright?: string;
  style?: CSSProperties;
}) {
  return (
    <footer
      style={{
        backgroundColor: '#0f172a',
        color: '#e2e8f0',
        padding: '40px 24px',
        marginTop: '24px',
        ...style,
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ fontWeight: 800, letterSpacing: '0.08em', fontSize: '1rem', marginBottom: '6px' }}>
            {brandName}
          </div>
          <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>{tagline}</div>
        </div>
        <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>{copyright}</div>
      </div>
    </footer>
  );
}

export function ensureComponentsRegistered(): void {
  if (registered) return;
  registered = true;

  // Layout Primitives
  registerComponent({
    name: 'Section',
    displayName: 'Section',
    category: 'Layout',
    acceptsChildren: true,
    props: {
      maxWidth: { type: 'string', defaultValue: '1200px', displayName: 'Max Width' },
    },
    defaultStyles: { padding: '40px 24px' },
    component: Section,
  });

  registerComponent({
    name: 'Container',
    displayName: 'Container',
    category: 'Layout',
    acceptsChildren: true,
    props: {
      maxWidth: { type: 'string', defaultValue: '1200px', displayName: 'Max Width' },
      centered: { type: 'boolean', defaultValue: true, displayName: 'Centered' },
    },
    defaultStyles: { padding: '16px' },
    component: Container,
  });

  registerComponent({
    name: 'Row',
    displayName: 'Row',
    category: 'Layout',
    acceptsChildren: true,
    props: {
      gap: { type: 'number', defaultValue: 16, min: 0, max: 96, displayName: 'Gap (px)' },
      alignItems: {
        type: 'choice',
        options: ['flex-start', 'center', 'flex-end', 'stretch'],
        defaultValue: 'center',
        displayName: 'Align Items',
      },
      justifyContent: {
        type: 'choice',
        options: ['flex-start', 'center', 'flex-end', 'space-between', 'space-around'],
        defaultValue: 'flex-start',
        displayName: 'Justify',
      },
      wrap: { type: 'boolean', defaultValue: true, displayName: 'Wrap' },
    },
    component: Row,
  });

  registerComponent({
    name: 'Column',
    displayName: 'Column',
    category: 'Layout',
    acceptsChildren: true,
    props: {
      gap: { type: 'number', defaultValue: 12, min: 0, max: 96, displayName: 'Gap (px)' },
      alignItems: {
        type: 'choice',
        options: ['stretch', 'flex-start', 'center', 'flex-end'],
        defaultValue: 'stretch',
        displayName: 'Align Items',
      },
      justifyContent: {
        type: 'choice',
        options: ['flex-start', 'center', 'flex-end', 'space-between'],
        defaultValue: 'flex-start',
        displayName: 'Justify',
      },
      flex: { type: 'string', defaultValue: '1', displayName: 'Flex' },
    },
    component: Column,
  });

  registerComponent({
    name: 'Stack',
    displayName: 'Stack',
    category: 'Layout',
    acceptsChildren: true,
    props: {
      minHeight: { type: 'number', defaultValue: 200, min: 40, max: 800, displayName: 'Min Height (px)' },
      alignItems: {
        type: 'choice',
        options: ['flex-start', 'center', 'flex-end'],
        defaultValue: 'center',
        displayName: 'Align',
      },
      justifyContent: {
        type: 'choice',
        options: ['flex-start', 'center', 'flex-end'],
        defaultValue: 'center',
        displayName: 'Justify',
      },
    },
    component: Stack,
  });

  registerComponent({
    name: 'Grid',
    displayName: 'Grid',
    category: 'Layout',
    acceptsChildren: true,
    props: {
      columns: { type: 'number', defaultValue: 2, min: 1, max: 6, displayName: 'Columns' },
      gap: { type: 'number', defaultValue: 20, min: 0, max: 64, displayName: 'Gap (px)' },
    },
    component: Grid,
  });

  // Typography
  registerComponent({
    name: 'Heading',
    displayName: 'Heading',
    category: 'Typography',
    props: {
      text: { type: 'string', defaultValue: 'New Heading', displayName: 'Text' },
      level: { type: 'choice', options: ['h1', 'h2', 'h3'], defaultValue: 'h2', displayName: 'Tag' },
      align: { type: 'choice', options: ['left', 'center', 'right'], defaultValue: 'left', displayName: 'Align' },
      color: { type: 'color', defaultValue: '#0f172a', displayName: 'Color' },
      fontSize: { type: 'number', defaultValue: 32, min: 14, max: 96, displayName: 'Font Size (px)' },
    },
    component: Heading,
  });

  registerComponent({
    name: 'Text',
    displayName: 'Text',
    category: 'Typography',
    props: {
      text: { type: 'string', defaultValue: 'Write your storefront copy here.', displayName: 'Text' },
      align: { type: 'choice', options: ['left', 'center', 'right'], defaultValue: 'left', displayName: 'Align' },
      color: { type: 'color', defaultValue: '#475569', displayName: 'Color' },
      fontSize: { type: 'number', defaultValue: 16, min: 10, max: 48, displayName: 'Font Size (px)' },
    },
    component: TextBlock,
  });

  registerComponent({
    name: 'Badge',
    displayName: 'Badge',
    category: 'Typography',
    props: {
      text: { type: 'string', defaultValue: 'NEW SEASON', displayName: 'Text' },
      bgColor: { type: 'color', defaultValue: '#e2e8f0', displayName: 'Background' },
      textColor: { type: 'color', defaultValue: '#0f172a', displayName: 'Text Color' },
      borderRadius: { type: 'number', defaultValue: 9999, min: 0, max: 9999, displayName: 'Radius' },
    },
    component: Badge,
  });

  // Inputs & Interactive
  registerComponent({
    name: 'Button',
    displayName: 'Button',
    category: 'Inputs',
    props: {
      label: { type: 'string', defaultValue: 'Shop Now', displayName: 'Label' },
      href: { type: 'string', defaultValue: '#products', displayName: 'Link URL' },
      variant: { type: 'choice', options: ['solid', 'outline'], defaultValue: 'solid', displayName: 'Variant' },
      bgColor: { type: 'color', defaultValue: '#0f172a', displayName: 'Accent Color' },
      textColor: { type: 'color', defaultValue: '#ffffff', displayName: 'Text Color' },
      borderRadius: { type: 'number', defaultValue: 8, min: 0, max: 9999, displayName: 'Radius' },
    },
    component: ActionButton,
  });

  registerComponent({
    name: 'TextField',
    displayName: 'Text Field',
    category: 'Inputs',
    props: {
      label: { type: 'string', defaultValue: '', displayName: 'Label' },
      placeholder: { type: 'string', defaultValue: 'Enter your email...', displayName: 'Placeholder' },
      inputType: {
        type: 'choice',
        options: ['text', 'email', 'search', 'number'],
        defaultValue: 'email',
        displayName: 'Input Type',
      },
      defaultValue: { type: 'string', defaultValue: '', displayName: 'Default Value' },
      fullWidth: { type: 'boolean', defaultValue: false, displayName: 'Full Width' },
    },
    component: TextField,
  });

  registerComponent({
    name: 'Icon',
    displayName: 'Icon',
    category: 'Inputs',
    props: {
      name: {
        type: 'choice',
        options: Object.keys(ICON_MAP),
        defaultValue: 'sparkles',
        displayName: 'Icon',
      },
      size: { type: 'number', defaultValue: 24, min: 12, max: 96, displayName: 'Size (px)' },
      color: { type: 'color', defaultValue: '#0f172a', displayName: 'Color' },
    },
    component: IconWidget,
  });

  // Media
  registerComponent({
    name: 'Image',
    displayName: 'Image',
    category: 'Media',
    props: {
      src: {
        type: 'imageUrl',
        defaultValue: '/template-assets/fashion-hero.jpg',
        displayName: 'Image',
      },
      alt: { type: 'string', defaultValue: 'Product showcase', displayName: 'Alt Text' },
      height: { type: 'number', defaultValue: 360, min: 60, max: 800, displayName: 'Height (px)' },
      objectFit: { type: 'choice', options: ['cover', 'contain'], defaultValue: 'cover', displayName: 'Fit' },
      objectPosition: {
        type: 'choice',
        options: ['center', 'top', 'bottom', 'left', 'right'],
        defaultValue: 'center',
        displayName: 'Position',
      },
      borderRadius: { type: 'number', defaultValue: 12, min: 0, max: 64, displayName: 'Radius' },
    },
    component: ImageBlock,
  });

  // Commerce
  registerComponent({
    name: 'AnnouncementBar',
    displayName: 'Announcement Bar',
    category: 'Commerce',
    props: {
      text: { type: 'string', defaultValue: 'Free express shipping on orders over $75', displayName: 'Message' },
      bgColor: { type: 'color', defaultValue: '#0f172a', displayName: 'Background' },
      textColor: { type: 'color', defaultValue: '#f8fafc', displayName: 'Text Color' },
    },
    component: AnnouncementBar,
  });

  registerComponent({
    name: 'StoreNavbar',
    displayName: 'Store Navbar',
    category: 'Commerce',
    props: {
      brandName: { type: 'string', defaultValue: 'ATELIER', displayName: 'Brand Name' },
      linksCsv: { type: 'string', defaultValue: 'New Arrivals, Apparel, Accessories', displayName: 'Nav Links (CSV)' },
      ctaLabel: { type: 'string', defaultValue: 'Cart (0)', displayName: 'Cart Label' },
    },
    component: StoreNavbar,
  });

  registerComponent({
    name: 'ProductGrid',
    displayName: 'Product Grid',
    category: 'Commerce',
    acceptsChildren: true,
    isRepeater: true,
    props: {
      columns: { type: 'number', defaultValue: 3, min: 1, max: 4, displayName: 'Columns' },
      gap: { type: 'number', defaultValue: 24, min: 0, max: 64, displayName: 'Gap (px)' },
      showPrice: { type: 'boolean', defaultValue: true, displayName: 'Show Price (Legacy)' },
      showAddToCart: { type: 'boolean', defaultValue: true, displayName: 'Show Add to Cart (Legacy)' },
    },
    component: ProductGrid,
  });

  registerComponent({
    name: 'StoreFooter',
    displayName: 'Store Footer',
    category: 'Commerce',
    props: {
      brandName: { type: 'string', defaultValue: 'ATELIER', displayName: 'Brand Name' },
      tagline: { type: 'string', defaultValue: 'Multi-tenant commerce storefront.', displayName: 'Tagline' },
      copyright: { type: 'string', defaultValue: '© 2026 Atelier Commerce.', displayName: 'Copyright' },
    },
    component: StoreFooter,
  });
}
