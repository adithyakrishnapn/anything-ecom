import type { BuilderNode, PageDocument } from './ast';

export interface WidgetPreset {
  id: string;
  name: string;
  description: string;
  build: () => BuilderNode;
}

export function createHeroBannerPreset(): BuilderNode {
  return {
    id: 'hero_section',
    type: 'Section',
    label: 'Hero Banner',
    props: { maxWidth: '1200px' },
    styles: {
      backgroundColor: '#f1f5f9',
      padding: '56px 24px',
    },
    children: [
      {
        id: 'hero_row',
        type: 'Row',
        label: 'Hero Row',
        props: { gap: 36, alignItems: 'center', justifyContent: 'space-between', wrap: true },
        children: [
          {
            id: 'hero_left_col',
            type: 'Column',
            label: 'Hero Content Column',
            props: { gap: 16, alignItems: 'flex-start', justifyContent: 'center', flex: '1.1' },
            children: [
              {
                id: 'hero_eyebrow_row',
                type: 'Row',
                label: 'Eyebrow Row',
                props: { gap: 8, alignItems: 'center', justifyContent: 'flex-start', wrap: false },
                children: [
                  {
                    id: 'hero_eyebrow_icon',
                    type: 'Icon',
                    label: 'Sparkles Icon',
                    props: { name: 'sparkles', size: 18, color: '#2563eb' },
                  },
                  {
                    id: 'hero_badge',
                    type: 'Badge',
                    label: 'Season Badge',
                    props: {
                      text: 'AUTUMN / WINTER COLLECTION',
                      bgColor: '#dbeafe',
                      textColor: '#1e40af',
                      borderRadius: 9999,
                    },
                  },
                ],
              },
              {
                id: 'hero_heading',
                type: 'Heading',
                label: 'Hero Heading',
                props: {
                  text: 'Minimalist Essentials Built to Last',
                  level: 'h1',
                  align: 'left',
                  color: '#0f172a',
                  fontSize: 44,
                },
              },
              {
                id: 'hero_subheading',
                type: 'Text',
                label: 'Hero Subheading',
                props: {
                  text: 'Crafted from organic heavyweight cotton and recycled technical fabrics. Designed for everyday movement.',
                  align: 'left',
                  color: '#475569',
                  fontSize: 17,
                },
              },
              {
                id: 'hero_cta_row',
                type: 'Row',
                label: 'CTA Buttons Row',
                props: { gap: 12, alignItems: 'center', justifyContent: 'flex-start', wrap: true },
                styles: { marginTop: '8px' },
                children: [
                  {
                    id: 'hero_btn_primary',
                    type: 'Button',
                    label: 'Primary CTA',
                    props: {
                      label: 'Shop Collection',
                      href: '#products',
                      variant: 'solid',
                      bgColor: '#0f172a',
                      textColor: '#ffffff',
                      borderRadius: 8,
                    },
                  },
                  {
                    id: 'hero_btn_secondary',
                    type: 'Button',
                    label: 'Secondary CTA',
                    props: {
                      label: 'Explore Lookbook',
                      href: '#products',
                      variant: 'outline',
                      bgColor: '#0f172a',
                      textColor: '#0f172a',
                      borderRadius: 8,
                    },
                  },
                ],
              },
            ],
          },
          {
            id: 'hero_right_col',
            type: 'Column',
            label: 'Hero Media Column',
            props: { gap: 0, alignItems: 'stretch', justifyContent: 'center', flex: '1' },
            children: [
              {
                id: 'hero_image',
                type: 'Image',
                label: 'Hero Image',
                props: {
                  src: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80',
                  alt: 'Minimalist Essentials Collection',
                  height: 380,
                  objectFit: 'cover',
                  borderRadius: 16,
                },
              },
            ],
          },
        ],
      },
    ],
  };
}

export function createTrustFeaturesPreset(): BuilderNode {
  return {
    id: 'trust_section',
    type: 'Section',
    label: 'Trust Features',
    props: { maxWidth: '1200px' },
    styles: { padding: '32px 24px', borderBottom: '1px solid #e2e8f0' },
    children: [
      {
        id: 'trust_grid',
        type: 'Grid',
        label: 'Features Grid',
        props: { columns: 3, gap: 24 },
        children: [
          {
            id: 'trust_col_1',
            type: 'Column',
            label: 'Feature 1',
            props: { gap: 6, alignItems: 'flex-start', flex: '1' },
            children: [
              { id: 'trust_icon_1', type: 'Icon', label: 'Truck Icon', props: { name: 'truck', size: 22, color: '#0f172a' } },
              { id: 'trust_h_1', type: 'Heading', label: 'Title', props: { text: 'Free Express Shipping', level: 'h3', fontSize: 16, color: '#0f172a' } },
              { id: 'trust_t_1', type: 'Text', label: 'Subtitle', props: { text: 'Complimentary worldwide delivery on orders over $75.', fontSize: 14, color: '#64748b' } },
            ],
          },
          {
            id: 'trust_col_2',
            type: 'Column',
            label: 'Feature 2',
            props: { gap: 6, alignItems: 'flex-start', flex: '1' },
            children: [
              { id: 'trust_icon_2', type: 'Icon', label: 'Shield Icon', props: { name: 'shield-check', size: 22, color: '#0f172a' } },
              { id: 'trust_h_2', type: 'Heading', label: 'Title', props: { text: '2-Year Quality Guarantee', level: 'h3', fontSize: 16, color: '#0f172a' } },
              { id: 'trust_t_2', type: 'Text', label: 'Subtitle', props: { text: 'Built with durable materials and backed by free repairs.', fontSize: 14, color: '#64748b' } },
            ],
          },
          {
            id: 'trust_col_3',
            type: 'Column',
            label: 'Feature 3',
            props: { gap: 6, alignItems: 'flex-start', flex: '1' },
            children: [
              { id: 'trust_icon_3', type: 'Icon', label: 'Star Icon', props: { name: 'star', size: 22, color: '#0f172a' } },
              { id: 'trust_h_3', type: 'Heading', label: 'Title', props: { text: '30-Day Easy Returns', level: 'h3', fontSize: 16, color: '#0f172a' } },
              { id: 'trust_t_3', type: 'Text', label: 'Subtitle', props: { text: 'Hassle-free exchanges and instant store credit.', fontSize: 14, color: '#64748b' } },
            ],
          },
        ],
      },
    ],
  };
}

export function createNewsletterPreset(): BuilderNode {
  return {
    id: 'newsletter_section',
    type: 'Section',
    label: 'Newsletter Bar',
    props: { maxWidth: '1200px' },
    styles: { backgroundColor: '#f8fafc', padding: '48px 24px', borderTop: '1px solid #e2e8f0' },
    children: [
      {
        id: 'newsletter_row',
        type: 'Row',
        label: 'Newsletter Row',
        props: { gap: 24, alignItems: 'center', justifyContent: 'space-between', wrap: true },
        children: [
          {
            id: 'newsletter_copy_col',
            type: 'Column',
            label: 'Copy Column',
            props: { gap: 6, alignItems: 'flex-start', flex: '1' },
            children: [
              { id: 'newsletter_h', type: 'Heading', label: 'Heading', props: { text: 'Join the Drop List', level: 'h2', fontSize: 24, color: '#0f172a' } },
              { id: 'newsletter_t', type: 'Text', label: 'Subtext', props: { text: 'Get early access to seasonal releases and private sales.', fontSize: 15, color: '#64748b' } },
            ],
          },
          {
            id: 'newsletter_form_row',
            type: 'Row',
            label: 'Form Row',
            props: { gap: 10, alignItems: 'center', justifyContent: 'flex-end', wrap: true },
            children: [
              {
                id: 'newsletter_input',
                type: 'TextField',
                label: 'Email Input',
                props: { placeholder: 'you@example.com', inputType: 'email', fullWidth: false },
              },
              {
                id: 'newsletter_btn',
                type: 'Button',
                label: 'Subscribe Button',
                props: { label: 'Subscribe', href: '#', variant: 'solid', bgColor: '#0f172a', textColor: '#ffffff', borderRadius: 8 },
              },
            ],
          },
        ],
      },
    ],
  };
}

export function createStoreHeaderPreset(): BuilderNode {
  return {
    id: 'header_section',
    type: 'Section',
    label: 'Store Header',
    props: { maxWidth: '1200px' },
    styles: {
      backgroundColor: '#ffffff',
      borderBottom: '1px solid #e2e8f0',
      padding: '16px 24px',
    },
    children: [
      {
        id: 'header_row',
        type: 'Row',
        label: 'Header Row',
        props: { gap: 16, alignItems: 'center', justifyContent: 'space-between', wrap: true },
        children: [
          {
            id: 'header_brand',
            type: 'Text',
            label: 'Brand Name',
            props: {
              text: 'ATELIER',
              align: 'left',
              color: '#0f172a',
              fontSize: 18,
            },
            styles: {
              fontWeight: 800,
              letterSpacing: '0.08em',
            },
          },
          {
            id: 'header_nav',
            type: 'Row',
            label: 'Nav Links',
            props: { gap: 24, alignItems: 'center', justifyContent: 'center', wrap: true },
            styles: { width: 'auto' },
            children: [
              {
                id: 'nav_link_1',
                type: 'Text',
                label: 'Nav Link 1',
                props: { text: 'New Arrivals', align: 'left', color: '#475569', fontSize: 14 },
                styles: { cursor: 'pointer' },
              },
              {
                id: 'nav_link_2',
                type: 'Text',
                label: 'Nav Link 2',
                props: { text: 'Apparel', align: 'left', color: '#475569', fontSize: 14 },
                styles: { cursor: 'pointer' },
              },
              {
                id: 'nav_link_3',
                type: 'Text',
                label: 'Nav Link 3',
                props: { text: 'Accessories', align: 'left', color: '#475569', fontSize: 14 },
                styles: { cursor: 'pointer' },
              },
              {
                id: 'nav_link_4',
                type: 'Text',
                label: 'Nav Link 4',
                props: { text: 'About', align: 'left', color: '#475569', fontSize: 14 },
                styles: { cursor: 'pointer' },
              },
            ],
          },
          {
            id: 'header_cart',
            type: 'Button',
            label: 'Cart Button',
            props: {
              label: 'Cart (0)',
              href: '#cart',
              variant: 'solid',
              bgColor: '#f1f5f9',
              textColor: '#0f172a',
              borderRadius: 9999,
            },
            styles: {
              padding: '7px 14px',
              fontSize: '0.85rem',
            },
          },
        ],
      },
    ],
  };
}

export function createProductGridPreset(): BuilderNode {
  return {
    id: 'product_grid_1',
    type: 'ProductGrid',
    label: 'Product Grid (Loop)',
    props: {
      columns: 3,
      gap: 24,
      showPrice: true,
      showAddToCart: true,
    },
    children: [
      {
        id: 'product_card_template',
        type: 'Column',
        label: 'Product Card Template',
        props: {
          gap: 0,
          alignItems: 'stretch',
          justifyContent: 'flex-start',
          flex: '1',
        },
        styles: {
          minWidth: '0',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
          overflow: 'hidden',
          backgroundColor: '#ffffff',
          height: '100%',
        },
        children: [
          {
            id: 'product_card_image',
            type: 'Image',
            label: 'Product Image',
            props: {
              src: '{{product.image}}',
              alt: '{{product.title}}',
              height: 240,
              objectFit: 'cover',
              borderRadius: 0,
            },
          },
          {
            id: 'product_card_body',
            type: 'Column',
            label: 'Card Body',
            props: {
              gap: 8,
              alignItems: 'stretch',
              justifyContent: 'space-between',
              flex: '1',
            },
            styles: {
              minWidth: '0',
              padding: '16px',
            },
            children: [
              {
                id: 'product_card_category',
                type: 'Text',
                label: 'Product Category',
                props: {
                  text: '{{product.category}}',
                  align: 'left',
                  color: '#64748b',
                  fontSize: 12,
                },
                styles: {
                  textTransform: 'uppercase',
                  fontWeight: 600,
                },
              },
              {
                id: 'product_card_title',
                type: 'Text',
                label: 'Product Title',
                props: {
                  text: '{{product.title}}',
                  align: 'left',
                  color: '#0f172a',
                  fontSize: 16,
                },
                styles: {
                  fontWeight: 600,
                },
              },
              {
                id: 'product_card_price',
                type: 'Text',
                label: 'Product Price',
                props: {
                  text: '{{product.formattedPrice}}',
                  align: 'left',
                  color: '#0f172a',
                  fontSize: 17,
                },
                styles: {
                  fontWeight: 700,
                },
              },
              {
                id: 'product_card_cta',
                type: 'Button',
                label: 'Add to Cart Button',
                props: {
                  label: 'Add to Cart',
                  href: '#cart',
                  variant: 'solid',
                  bgColor: '#0f172a',
                  textColor: '#ffffff',
                  borderRadius: 8,
                },
                styles: {
                  width: '100%',
                  padding: '9px 14px',
                  fontSize: '0.85rem',
                },
              },
            ],
          },
        ],
      },
    ],
  };
}

export const WIDGET_PRESETS: WidgetPreset[] = [
  {
    id: 'preset_header',
    name: 'Store Header',
    description: 'Editable Row with Brand, Nav Links & Cart Button',
    build: createStoreHeaderPreset,
  },
  {
    id: 'preset_product_grid',
    name: 'Product Grid (Loop)',
    description: 'Repeater grid where editing one card updates all products',
    build: createProductGridPreset,
  },
  {
    id: 'preset_hero',
    name: 'Hero Banner',
    description: 'Nested Row + Columns + Badge + Heading + Text + Buttons + Image',
    build: createHeroBannerPreset,
  },
  {
    id: 'preset_trust',
    name: 'Trust Features Grid',
    description: '3-column Grid with Icons, Headings & Text',
    build: createTrustFeaturesPreset,
  },
  {
    id: 'preset_newsletter',
    name: 'Newsletter Signup',
    description: 'Row with Copy Column, TextField & Button',
    build: createNewsletterPreset,
  },
];

export const DEFAULT_STOREFRONT_PAGE: PageDocument = {
  id: 'page_home',
  storeSlug: 'demo-store',
  pageSlug: 'home',
  title: 'Home Storefront',
  updatedAt: new Date().toISOString(),
  root: {
    id: 'root_page',
    type: 'Section',
    label: 'Page Root',
    props: { maxWidth: '100%' },
    styles: {
      backgroundColor: '#ffffff',
      minHeight: '100vh',
      padding: '0px',
    },
    children: [
      {
        id: 'announcement_1',
        type: 'AnnouncementBar',
        label: 'Announcement Bar',
        props: {
          text: 'Free express shipping on orders over $75 — Use code LAUNCH20',
          bgColor: '#0f172a',
          textColor: '#f8fafc',
        },
      },
      createStoreHeaderPreset(),
      createHeroBannerPreset(),
      createTrustFeaturesPreset(),
      {
        id: 'products_section',
        type: 'Section',
        label: 'Featured Collection',
        props: { maxWidth: '1200px' },
        styles: {
          padding: '56px 24px',
        },
        children: [
          {
            id: 'heading_featured',
            type: 'Heading',
            label: 'Section Heading',
            props: {
              text: 'Featured Products',
              level: 'h2',
              align: 'left',
              color: '#0f172a',
              fontSize: 28,
            },
            styles: {
              marginBottom: '8px',
            },
          },
          {
            id: 'text_featured_sub',
            type: 'Text',
            label: 'Section Subtitle',
            props: {
              text: 'Curated bestsellers from our latest seasonal drop.',
              align: 'left',
              color: '#64748b',
              fontSize: 16,
            },
            styles: {
              marginBottom: '28px',
            },
          },
          createProductGridPreset(),
        ],
      },
      createNewsletterPreset(),
      {
        id: 'footer_1',
        type: 'StoreFooter',
        label: 'Store Footer',
        props: {
          brandName: 'ATELIER',
          tagline: 'Multi-tenant commerce powered by Plasmic-style Builder + Arri + BaaS.',
          copyright: '© 2026 Atelier Commerce. All rights reserved.',
        },
      },
    ],
  },
};

export interface StorefrontTemplate {
  id: string;
  name: string;
  category: 'Fashion' | 'Electronics' | 'Beauty' | 'Food & Beverage';
  description: string;
  accentColor: string;
  tags: string[];
  buildDocument: (storeSlug?: string, pageSlug?: string) => PageDocument;
}

interface TemplateThemeConfig {
  id: string;
  title: string;
  brandName: string;
  announcement: string;
  announcementBg: string;
  announcementText: string;
  headerBg: string;
  headerText: string;
  navLinks: [string, string, string, string];
  cartLabel: string;
  pageBg: string;
  heroBg: string;
  heroBadge: string;
  badgeBg: string;
  badgeText: string;
  heroHeading: string;
  heroHeadingColor: string;
  heroSubheading: string;
  heroSubheadingColor: string;
  heroImage: string;
  primaryBtnLabel: string;
  primaryBtnBg: string;
  primaryBtnText: string;
  secondaryBtnLabel: string;
  productsHeading: string;
  productsSubheading: string;
  gridColumns: number;
  cardBtnBg: string;
  cardBtnText: string;
  footerBg: string;
  footerTagline: string;
  footerCopyright: string;
}

function buildBrandedDocument(
  cfg: TemplateThemeConfig,
  storeSlug = 'demo-store',
  pageSlug = 'home'
): PageDocument {
  const grid = createProductGridPreset();
  grid.props = { ...grid.props, columns: cfg.gridColumns };
  // Style the loop CTA button to match the template accent
  const card = grid.children?.[0];
  const cardBody = card?.children?.[1];
  const cardBtn = cardBody?.children?.[3];
  if (cardBtn) {
    cardBtn.props = { ...cardBtn.props, bgColor: cfg.cardBtnBg, textColor: cfg.cardBtnText };
  }

  return {
    id: `page_${storeSlug}_${pageSlug}`,
    storeSlug,
    pageSlug,
    title: cfg.title,
    updatedAt: new Date().toISOString(),
    root: {
      id: 'root_page',
      type: 'Section',
      label: 'Page Root',
      props: { maxWidth: '100%' },
      styles: {
        backgroundColor: cfg.pageBg,
        minHeight: '100vh',
        padding: '0px',
      },
      children: [
        {
          id: 'announcement_1',
          type: 'AnnouncementBar',
          label: 'Announcement Bar',
          props: {
            text: cfg.announcement,
            bgColor: cfg.announcementBg,
            textColor: cfg.announcementText,
          },
        },
        {
          id: 'header_section',
          type: 'Section',
          label: 'Store Header',
          props: { maxWidth: '1200px' },
          styles: {
            backgroundColor: cfg.headerBg,
            borderBottom: '1px solid #e2e8f0',
            padding: '16px 24px',
          },
          children: [
            {
              id: 'header_row',
              type: 'Row',
              label: 'Header Row',
              props: { gap: 16, alignItems: 'center', justifyContent: 'space-between', wrap: true },
              children: [
                {
                  id: 'header_brand',
                  type: 'Text',
                  label: 'Brand Name',
                  props: { text: cfg.brandName, align: 'left', color: cfg.headerText, fontSize: 18 },
                  styles: { fontWeight: 800, letterSpacing: '0.08em' },
                },
                {
                  id: 'header_nav',
                  type: 'Row',
                  label: 'Nav Links',
                  props: { gap: 24, alignItems: 'center', justifyContent: 'center', wrap: true },
                  styles: { width: 'auto' },
                  children: cfg.navLinks.map((label, idx) => ({
                    id: `nav_link_${idx + 1}`,
                    type: 'Text',
                    label: `Nav Link ${idx + 1}`,
                    props: { text: label, align: 'left', color: cfg.headerText, fontSize: 14 },
                    styles: { cursor: 'pointer', opacity: 0.85 },
                  })),
                },
                {
                  id: 'header_cart',
                  type: 'Button',
                  label: 'Cart Button',
                  props: {
                    label: cfg.cartLabel,
                    href: '#cart',
                    variant: 'solid',
                    bgColor: cfg.primaryBtnBg,
                    textColor: cfg.primaryBtnText,
                    borderRadius: 9999,
                  },
                  styles: { padding: '7px 14px', fontSize: '0.85rem' },
                },
              ],
            },
          ],
        },
        {
          id: 'hero_section',
          type: 'Section',
          label: 'Hero Banner',
          props: { maxWidth: '1200px' },
          styles: { backgroundColor: cfg.heroBg, padding: '56px 24px' },
          children: [
            {
              id: 'hero_row',
              type: 'Row',
              label: 'Hero Row',
              props: { gap: 36, alignItems: 'center', justifyContent: 'space-between', wrap: true },
              children: [
                {
                  id: 'hero_left_col',
                  type: 'Column',
                  label: 'Hero Content Column',
                  props: { gap: 16, alignItems: 'flex-start', justifyContent: 'center', flex: '1.1' },
                  children: [
                    {
                      id: 'hero_badge',
                      type: 'Badge',
                      label: 'Hero Badge',
                      props: {
                        text: cfg.heroBadge,
                        bgColor: cfg.badgeBg,
                        textColor: cfg.badgeText,
                        borderRadius: 9999,
                      },
                    },
                    {
                      id: 'hero_heading',
                      type: 'Heading',
                      label: 'Hero Heading',
                      props: {
                        text: cfg.heroHeading,
                        level: 'h1',
                        align: 'left',
                        color: cfg.heroHeadingColor,
                        fontSize: 44,
                      },
                    },
                    {
                      id: 'hero_subheading',
                      type: 'Text',
                      label: 'Hero Subheading',
                      props: {
                        text: cfg.heroSubheading,
                        align: 'left',
                        color: cfg.heroSubheadingColor,
                        fontSize: 17,
                      },
                    },
                    {
                      id: 'hero_cta_row',
                      type: 'Row',
                      label: 'CTA Buttons Row',
                      props: { gap: 12, alignItems: 'center', justifyContent: 'flex-start', wrap: true },
                      styles: { marginTop: '8px' },
                      children: [
                        {
                          id: 'hero_btn_primary',
                          type: 'Button',
                          label: 'Primary CTA',
                          props: {
                            label: cfg.primaryBtnLabel,
                            href: '#products',
                            variant: 'solid',
                            bgColor: cfg.primaryBtnBg,
                            textColor: cfg.primaryBtnText,
                            borderRadius: 8,
                          },
                        },
                        {
                          id: 'hero_btn_secondary',
                          type: 'Button',
                          label: 'Secondary CTA',
                          props: {
                            label: cfg.secondaryBtnLabel,
                            href: '#newsletter',
                            variant: 'outline',
                            bgColor: cfg.primaryBtnBg,
                            textColor: cfg.primaryBtnBg,
                            borderRadius: 8,
                          },
                        },
                      ],
                    },
                  ],
                },
                {
                  id: 'hero_right_col',
                  type: 'Column',
                  label: 'Hero Media Column',
                  props: { gap: 12, alignItems: 'stretch', justifyContent: 'center', flex: '0.9' },
                  children: [
                    {
                      id: 'hero_image',
                      type: 'Image',
                      label: 'Hero Image',
                      props: {
                        src: cfg.heroImage,
                        alt: cfg.title,
                        height: 360,
                        objectFit: 'cover',
                        borderRadius: 16,
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        createTrustFeaturesPreset(),
        {
          id: 'products_section',
          type: 'Section',
          label: 'Featured Collection',
          props: { maxWidth: '1200px' },
          styles: { padding: '56px 24px' },
          children: [
            {
              id: 'heading_featured',
              type: 'Heading',
              label: 'Section Heading',
              props: {
                text: cfg.productsHeading,
                level: 'h2',
                align: 'left',
                color: '#0f172a',
                fontSize: 28,
              },
              styles: { marginBottom: '8px' },
            },
            {
              id: 'text_featured_sub',
              type: 'Text',
              label: 'Section Subtitle',
              props: {
                text: cfg.productsSubheading,
                align: 'left',
                color: '#64748b',
                fontSize: 16,
              },
              styles: { marginBottom: '28px' },
            },
            grid,
          ],
        },
        createNewsletterPreset(),
        {
          id: 'footer_1',
          type: 'StoreFooter',
          label: 'Store Footer',
          props: {
            brandName: cfg.brandName,
            tagline: cfg.footerTagline,
            copyright: cfg.footerCopyright,
          },
          styles: {
            backgroundColor: cfg.footerBg,
          },
        },
      ],
    },
  };
}

export const STOREFRONT_TEMPLATES: StorefrontTemplate[] = [
  {
    id: 'atelier-minimal',
    name: 'Atelier Minimal',
    category: 'Fashion',
    description: 'Clean editorial apparel storefront with crisp typography, composable header, and 3-column product loop.',
    accentColor: '#0f172a',
    tags: ['Apparel', 'Minimal', 'Editorial'],
    buildDocument: (storeSlug = 'demo-store', pageSlug = 'home') => ({
      ...DEFAULT_STOREFRONT_PAGE,
      id: `page_${storeSlug}_${pageSlug}`,
      storeSlug,
      pageSlug,
      updatedAt: new Date().toISOString(),
    }),
  },
  {
    id: 'volt-tech',
    name: 'Volt Audio & Tech',
    category: 'Electronics',
    description: 'High-contrast dark hero with electric blue CTAs designed for hardware, headphones, and gadgets.',
    accentColor: '#2563eb',
    tags: ['Hardware', 'Dark Hero', 'High Contrast'],
    buildDocument: (storeSlug, pageSlug) =>
      buildBrandedDocument(
        {
          id: 'volt-tech',
          title: 'Volt Tech Storefront',
          brandName: 'VOLT LABS',
          announcement: 'New Series-4 Studio Headphones — Pre-order ships free worldwide',
          announcementBg: '#1d4ed8',
          announcementText: '#ffffff',
          headerBg: '#090d16',
          headerText: '#f8fafc',
          navLinks: ['Headphones', 'Speakers', 'Accessories', 'Specs'],
          cartLabel: 'Bag (0)',
          pageBg: '#ffffff',
          heroBg: '#0f172a',
          heroBadge: 'SERIES 4 RELEASE',
          badgeBg: '#1e3a8a',
          badgeText: '#93c5fd',
          heroHeading: 'Precision Sound. Zero Distraction.',
          heroHeadingColor: '#ffffff',
          heroSubheading: 'Engineered with planar magnetic drivers and 48-hour lossless wireless battery life.',
          heroSubheadingColor: '#cbd5e1',
          heroImage: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
          primaryBtnLabel: 'Shop Audio',
          primaryBtnBg: '#2563eb',
          primaryBtnText: '#ffffff',
          secondaryBtnLabel: 'Compare Models',
          productsHeading: 'Flagship Hardware',
          productsSubheading: 'Built for creators, engineers, and audiophiles.',
          gridColumns: 3,
          cardBtnBg: '#2563eb',
          cardBtnText: '#ffffff',
          footerBg: '#090d16',
          footerTagline: 'Acoustic engineering from Berlin & Tokyo.',
          footerCopyright: '© 2026 Volt Labs Inc.',
        },
        storeSlug,
        pageSlug
      ),
  },
  {
    id: 'botanica-skin',
    name: 'Botanica Skincare',
    category: 'Beauty',
    description: 'Warm stone and forest-green organic beauty storefront crafted for clean skincare & wellness brands.',
    accentColor: '#166534',
    tags: ['Skincare', 'Organic', 'Warm Palette'],
    buildDocument: (storeSlug, pageSlug) =>
      buildBrandedDocument(
        {
          id: 'botanica-skin',
          title: 'Botanica Skincare',
          brandName: 'BOTANICA',
          announcement: 'Complimentary travel serum on all orders over $65',
          announcementBg: '#14532d',
          announcementText: '#f0fdf4',
          headerBg: '#faf8f5',
          headerText: '#1c1917',
          navLinks: ['Cleansers', 'Serums', 'Ritual Sets', 'Ingredients'],
          cartLabel: 'Tote (0)',
          pageBg: '#faf8f5',
          heroBg: '#f0ede6',
          heroBadge: 'COLD-PRESSED BOTANICALS',
          badgeBg: '#dcfce7',
          badgeText: '#166534',
          heroHeading: 'Daily Rituals Rooted in Nature.',
          heroHeadingColor: '#1c1917',
          heroSubheading: 'Dermatologist-tested formulas made with cold-pressed plant actives and zero synthetic fragrance.',
          heroSubheadingColor: '#57534e',
          heroImage: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=900&q=80',
          primaryBtnLabel: 'Explore Skincare',
          primaryBtnBg: '#166534',
          primaryBtnText: '#ffffff',
          secondaryBtnLabel: 'Take Skin Quiz',
          productsHeading: 'Best-Selling Formulas',
          productsSubheading: 'Small-batch botanical essentials for morning and evening.',
          gridColumns: 3,
          cardBtnBg: '#166534',
          cardBtnText: '#ffffff',
          footerBg: '#14532d',
          footerTagline: '100% vegan, cruelty-free botanical skincare.',
          footerCopyright: '© 2026 Botanica Apothecary.',
        },
        storeSlug,
        pageSlug
      ),
  },
  {
    id: 'roast-craft',
    name: 'Roast & Craft Coffee',
    category: 'Food & Beverage',
    description: 'Rich espresso & amber storefront tailored for specialty coffee roasters, subscriptions, and pantry goods.',
    accentColor: '#b45309',
    tags: ['Coffee', 'Subscriptions', 'Warm'],
    buildDocument: (storeSlug, pageSlug) =>
      buildBrandedDocument(
        {
          id: 'roast-craft',
          title: 'Roast & Craft Coffee',
          brandName: 'ROAST & CRAFT',
          announcement: 'Freshly roasted every Tuesday — Subscribe & save 15%',
          announcementBg: '#78350f',
          announcementText: '#fef3c7',
          headerBg: '#ffffff',
          headerText: '#1c1917',
          navLinks: ['Single Origin', 'Espresso', 'Subscriptions', 'Brew Guides'],
          cartLabel: 'Cart (0)',
          pageBg: '#ffffff',
          heroBg: '#fef3c7',
          heroBadge: 'HARVEST 2026',
          badgeBg: '#fde68a',
          badgeText: '#92400e',
          heroHeading: 'Small-Batch Coffee, Roasted to Order.',
          heroHeadingColor: '#1c1917',
          heroSubheading: 'Direct-trade beans sourced from family farms in Ethiopia, Colombia, and Guatemala.',
          heroSubheadingColor: '#57534e',
          heroImage: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80',
          primaryBtnLabel: 'Shop Roasts',
          primaryBtnBg: '#b45309',
          primaryBtnText: '#ffffff',
          secondaryBtnLabel: 'Start Subscription',
          productsHeading: 'Current Roasts',
          productsSubheading: 'Whole bean or ground fresh right before dispatch.',
          gridColumns: 3,
          cardBtnBg: '#b45309',
          cardBtnText: '#ffffff',
          footerBg: '#1c1917',
          footerTagline: 'Direct-trade specialty coffee roastery.',
          footerCopyright: '© 2026 Roast & Craft Co.',
        },
        storeSlug,
        pageSlug
      ),
  },
];

export function getStorefrontTemplateById(id: string): StorefrontTemplate | undefined {
  return STOREFRONT_TEMPLATES.find((t) => t.id === id);
}
