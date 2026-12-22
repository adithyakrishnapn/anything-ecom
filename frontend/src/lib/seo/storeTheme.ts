import { findNodeById, type BuilderNode } from '@/builder/ast';

export interface StoreTemplateTheme {
  announcementNode: BuilderNode | null;
  footerNode: BuilderNode | null;
  brandName: string;
  headerBg: string;
  headerText: string;
  headerBorder: string;
  navLinks: string[];
  cartLabel: string;
  pageBg: string;
  heroBg: string;
  heroHeadingColor: string;
  heroSubheadingColor: string;
  badgeBg: string;
  badgeText: string;
  accentBg: string;
  accentText: string;
  cardBg: string;
  cardBorder: string;
  cardRadius: string;
  btnRadius: number;
  headingColor: string;
  bodyColor: string;
  mutedColor: string;
}

function findFirstByType(node: BuilderNode, type: string): BuilderNode | null {
  if (node.type === type) return node;
  for (const child of node.children ?? []) {
    const found = findFirstByType(child, type);
    if (found) return found;
  }
  return null;
}

function isDarkHex(color?: string): boolean {
  if (!color || !color.startsWith('#')) return false;
  const hex = color.slice(1);
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex;
  if (full.length !== 6) return false;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export function extractStoreTheme(
  root: BuilderNode,
  fallbackBrand: string
): StoreTemplateTheme {
  const announcementNode =
    findNodeById(root, 'announcement_1') || findFirstByType(root, 'AnnouncementBar');
  const footerNodeRaw =
    findNodeById(root, 'footer_1') || findFirstByType(root, 'StoreFooter');
  const footerNode = footerNodeRaw
    ? {
        ...footerNodeRaw,
        styles: { ...(footerNodeRaw.styles ?? {}), marginTop: '0px' },
      }
    : null;

  const headerSection = findNodeById(root, 'header_section');
  const headerBrand = findNodeById(root, 'header_brand');
  const headerNav = findNodeById(root, 'header_nav');
  const headerCart = findNodeById(root, 'header_cart');

  const heroSection = findNodeById(root, 'hero_section');
  const heroBadge = findNodeById(root, 'hero_badge');
  const heroHeading = findNodeById(root, 'hero_heading');
  const heroSubheading = findNodeById(root, 'hero_subheading');
  const heroPrimaryBtn = findNodeById(root, 'hero_btn_primary');

  const productsHeading = findNodeById(root, 'heading_featured');
  const cardTemplate = findNodeById(root, 'product_card_template');
  const cardBtn = findNodeById(root, 'product_card_cta');

  const pageBg = String(root.styles?.backgroundColor || '#ffffff');
  const darkPage = isDarkHex(pageBg);

  const navLinks = (headerNav?.children ?? [])
    .map((child) => String(child.props?.text || '').trim())
    .filter(Boolean);

  return {
    announcementNode,
    footerNode,
    brandName: String(headerBrand?.props?.text || fallbackBrand || 'STORE').toUpperCase(),
    headerBg: String(headerSection?.styles?.backgroundColor || '#ffffff'),
    headerText: String(headerBrand?.props?.color || '#0f172a'),
    headerBorder: String(headerSection?.styles?.borderBottom || '1px solid #e2e8f0'),
    navLinks: navLinks.length > 0 ? navLinks : ['Shop', 'Collections', 'About'],
    cartLabel: String(headerCart?.props?.label || 'Cart (0)'),
    pageBg,
    heroBg: String(heroSection?.styles?.backgroundColor || '#f1f5f9'),
    heroHeadingColor: String(heroHeading?.props?.color || '#0f172a'),
    heroSubheadingColor: String(heroSubheading?.props?.color || '#475569'),
    badgeBg: String(heroBadge?.props?.bgColor || '#e2e8f0'),
    badgeText: String(heroBadge?.props?.textColor || '#0f172a'),
    accentBg: String(
      heroPrimaryBtn?.props?.bgColor || cardBtn?.props?.bgColor || '#0f172a'
    ),
    accentText: String(
      heroPrimaryBtn?.props?.textColor || cardBtn?.props?.textColor || '#ffffff'
    ),
    cardBg: String(
      cardTemplate?.styles?.backgroundColor || (darkPage ? '#111827' : '#ffffff')
    ),
    cardBorder: String(
      cardTemplate?.styles?.border ||
        (darkPage ? '1px solid #1f2937' : '1px solid #e2e8f0')
    ),
    cardRadius: String(cardTemplate?.styles?.borderRadius || '12px'),
    btnRadius: Number(heroPrimaryBtn?.props?.borderRadius ?? 8) || 8,
    headingColor: String(
      productsHeading?.props?.color || (darkPage ? '#f8fafc' : '#0f172a')
    ),
    bodyColor: darkPage ? '#e2e8f0' : '#1e293b',
    mutedColor: darkPage ? '#94a3b8' : '#64748b',
  };
}
