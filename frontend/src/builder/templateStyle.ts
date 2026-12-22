import type { BuilderNode, PageDocument } from './ast';
import { DEFAULT_STOREFRONT_PAGE } from './templates';

export interface TemplateStyleConfig {
  name?: string;
  pageBg?: string;
  fontFamily?: string;
  announcementBg?: string;
  announcementText?: string;
  headerBg?: string;
  headerText?: string;
  headerBorder?: string;
  heroBg?: string;
  heroHeadingColor?: string;
  heroSubheadingColor?: string;
  badgeBg?: string;
  badgeText?: string;
  primaryBtnBg?: string;
  primaryBtnText?: string;
  sectionHeadingColor?: string;
  sectionSubheadingColor?: string;
  cardBg?: string;
  cardBorder?: string;
  cardTitleColor?: string;
  cardCategoryColor?: string;
  cardBtnBg?: string;
  cardBtnText?: string;
  cardRadius?: string;
  buttonRadius?: number;
  newsletterBg?: string;
  footerBg?: string;
}

export function extractTemplateStyleJson(root: BuilderNode): TemplateStyleConfig {
  const byId = new Map<string, BuilderNode>();
  function walk(node: BuilderNode) {
    byId.set(node.id, node);
    for (const child of node.children ?? []) walk(child);
  }
  walk(root);

  const announcement = byId.get('announcement_1');
  const header = byId.get('header_section');
  const brand = byId.get('header_brand');
  const hero = byId.get('hero_section');
  const heroBadge = byId.get('hero_badge');
  const heroHeading = byId.get('hero_heading');
  const heroSub = byId.get('hero_subheading');
  const heroBtn = byId.get('hero_btn_primary');
  const featHeading = byId.get('heading_featured');
  const featSub = byId.get('text_featured_sub');
  const card = byId.get('product_card_template');
  const cardTitle = byId.get('product_card_title');
  const cardCat = byId.get('product_card_category');
  const cardBtn = byId.get('product_card_cta');
  const newsletter = byId.get('newsletter_section');
  const footer = byId.get('footer_1');

  return {
    name: 'Custom Store Style',
    pageBg: String(root.styles?.backgroundColor || '#ffffff'),
    fontFamily: root.styles?.fontFamily ? String(root.styles.fontFamily) : undefined,
    announcementBg: announcement?.props?.bgColor ? String(announcement.props.bgColor) : '#0f172a',
    announcementText: announcement?.props?.textColor ? String(announcement.props.textColor) : '#ffffff',
    headerBg: String(header?.styles?.backgroundColor || '#ffffff'),
    headerText: String(brand?.props?.color || '#0f172a'),
    headerBorder: String(header?.styles?.borderBottom || '1px solid #e2e8f0'),
    heroBg: String(hero?.styles?.backgroundColor || '#f1f5f9'),
    heroHeadingColor: String(heroHeading?.props?.color || '#0f172a'),
    heroSubheadingColor: String(heroSub?.props?.color || '#475569'),
    badgeBg: String(heroBadge?.props?.bgColor || '#dbeafe'),
    badgeText: String(heroBadge?.props?.textColor || '#1e40af'),
    primaryBtnBg: String(heroBtn?.props?.bgColor || '#0f172a'),
    primaryBtnText: String(heroBtn?.props?.textColor || '#ffffff'),
    sectionHeadingColor: String(featHeading?.props?.color || '#0f172a'),
    sectionSubheadingColor: String(featSub?.props?.color || '#64748b'),
    cardBg: String(card?.styles?.backgroundColor || '#ffffff'),
    cardBorder: String(card?.styles?.border || '1px solid #e2e8f0'),
    cardTitleColor: String(cardTitle?.props?.color || '#0f172a'),
    cardCategoryColor: String(cardCat?.props?.color || '#64748b'),
    cardBtnBg: String(cardBtn?.props?.bgColor || '#0f172a'),
    cardBtnText: String(cardBtn?.props?.textColor || '#ffffff'),
    cardRadius: String(card?.styles?.borderRadius || '12px'),
    buttonRadius: Number(heroBtn?.props?.borderRadius ?? 8),
    newsletterBg: String(newsletter?.styles?.backgroundColor || '#f8fafc'),
    footerBg: String(footer?.styles?.backgroundColor || '#0f172a'),
  };
}

export function applyTemplateStyleJson(
  root: BuilderNode,
  style: TemplateStyleConfig
): BuilderNode {
  function transform(node: BuilderNode, context: 'root' | 'header' | 'hero' | 'card' | 'newsletter' | 'trust' | 'body'): BuilderNode {
    let nextProps = node.props;
    let nextStyles = node.styles ? { ...node.styles } : undefined;
    const labelLower = (node.label || '').toLowerCase();

    let nextContext = context;
    if (node.id === 'header_section' || node.type === 'StoreNavbar' || labelLower.includes('header')) {
      nextContext = 'header';
    } else if (node.id === 'hero_section' || labelLower.includes('hero banner')) {
      nextContext = 'hero';
    } else if (node.id === 'product_card_template' || labelLower.includes('product card')) {
      nextContext = 'card';
    } else if (node.id === 'newsletter_section' || labelLower.includes('newsletter')) {
      nextContext = 'newsletter';
    } else if (node.id === 'trust_section' || labelLower.includes('trust')) {
      nextContext = 'trust';
    }

    const patchProp = (patch: Record<string, unknown>) => {
      nextProps = { ...nextProps, ...patch };
    };
    const patchStyle = (patch: Record<string, string | number | undefined>) => {
      nextStyles = { ...(nextStyles ?? {}), ...patch };
    };
    const clearStyleKeys = (...keys: Array<keyof NonNullable<BuilderNode['styles']>>) => {
      if (!nextStyles) return;
      for (const k of keys) {
        delete nextStyles[k];
      }
    };

    if (node.id === root.id) {
      if (style.pageBg) patchStyle({ backgroundColor: style.pageBg });
      if (style.fontFamily) patchStyle({ fontFamily: style.fontFamily });
    }

    if (node.id === 'announcement_1' || node.type === 'AnnouncementBar') {
      if (style.announcementBg) {
        patchProp({ bgColor: style.announcementBg });
        clearStyleKeys('backgroundColor');
      }
      if (style.announcementText) {
        patchProp({ textColor: style.announcementText });
        clearStyleKeys('color');
      }
    }

    if (node.id === 'header_section' || node.type === 'StoreNavbar' || (node.type === 'Section' && labelLower.includes('header'))) {
      if (style.headerBg) patchStyle({ backgroundColor: style.headerBg });
      if (style.headerBorder) patchStyle({ borderBottom: style.headerBorder });
      if (style.headerText && node.type === 'StoreNavbar') patchStyle({ color: style.headerText });
    }

    if (nextContext === 'header' && (node.type === 'Text' || node.id === 'header_brand' || node.id.startsWith('nav_link_'))) {
      if (style.headerText) {
        patchProp({ color: style.headerText });
        clearStyleKeys('color');
      }
    }

    if (node.id === 'header_cart' || (nextContext === 'header' && node.type === 'Button')) {
      if (style.primaryBtnBg) {
        patchProp({ bgColor: style.primaryBtnBg });
        clearStyleKeys('backgroundColor');
      }
      if (style.primaryBtnText) {
        patchProp({ textColor: style.primaryBtnText });
        clearStyleKeys('color');
      }
    }

    if (node.id === 'hero_section' || (node.type === 'Section' && labelLower.includes('hero'))) {
      if (style.heroBg) patchStyle({ backgroundColor: style.heroBg });
    }

    if (node.type === 'Badge' || node.id === 'hero_badge') {
      if (style.badgeBg) {
        patchProp({ bgColor: style.badgeBg });
        clearStyleKeys('backgroundColor');
      }
      if (style.badgeText) {
        patchProp({ textColor: style.badgeText });
        clearStyleKeys('color');
      }
    }

    if (node.id === 'hero_heading' || (nextContext === 'hero' && node.type === 'Heading')) {
      if (style.heroHeadingColor) {
        patchProp({ color: style.heroHeadingColor });
        clearStyleKeys('color');
      }
    }

    if (node.id === 'hero_subheading' || (nextContext === 'hero' && node.type === 'Text')) {
      if (style.heroSubheadingColor) {
        patchProp({ color: style.heroSubheadingColor });
        clearStyleKeys('color');
      }
    }

    if (node.id === 'hero_btn_secondary' || (node.type === 'Button' && nextProps.variant === 'outline')) {
      if (style.primaryBtnBg) {
        patchProp({ bgColor: style.primaryBtnBg, textColor: style.primaryBtnBg });
        clearStyleKeys('backgroundColor', 'color');
      }
      if (typeof style.buttonRadius === 'number') {
        patchProp({ borderRadius: style.buttonRadius });
      }
    } else if (
      node.id === 'hero_btn_primary' ||
      node.id === 'newsletter_btn' ||
      (node.type === 'Button' && nextContext !== 'header' && nextContext !== 'card')
    ) {
      if (style.primaryBtnBg) {
        patchProp({ bgColor: style.primaryBtnBg });
        clearStyleKeys('backgroundColor');
      }
      if (style.primaryBtnText) {
        patchProp({ textColor: style.primaryBtnText });
        clearStyleKeys('color');
      }
      if (typeof style.buttonRadius === 'number') {
        patchProp({ borderRadius: style.buttonRadius });
      }
    }

    if (
      node.id === 'heading_featured' ||
      node.id === 'newsletter_h' ||
      ((nextContext === 'body' || nextContext === 'trust' || nextContext === 'newsletter') &&
        node.type === 'Heading')
    ) {
      if (style.sectionHeadingColor) {
        patchProp({ color: style.sectionHeadingColor });
        clearStyleKeys('color');
      }
    }

    if (
      node.id === 'text_featured_sub' ||
      node.id === 'newsletter_t' ||
      ((nextContext === 'body' || nextContext === 'trust' || nextContext === 'newsletter') &&
        node.type === 'Text')
    ) {
      if (style.sectionSubheadingColor) {
        patchProp({ color: style.sectionSubheadingColor });
        clearStyleKeys('color');
      }
    }

    if (nextContext === 'trust' && node.type === 'Icon' && style.sectionHeadingColor) {
      patchProp({ color: style.sectionHeadingColor });
    }

    if (node.id === 'product_card_template') {
      if (style.cardBg) patchStyle({ backgroundColor: style.cardBg });
      if (style.cardBorder) patchStyle({ border: style.cardBorder });
      if (style.cardRadius) patchStyle({ borderRadius: style.cardRadius });
    }

    if (node.id === 'product_card_title' || node.id === 'product_card_price') {
      if (style.cardTitleColor) {
        patchProp({ color: style.cardTitleColor });
        clearStyleKeys('color');
      }
    }

    if (node.id === 'product_card_category') {
      if (style.cardCategoryColor) {
        patchProp({ color: style.cardCategoryColor });
        clearStyleKeys('color');
      }
    }

    if (node.id === 'product_card_cta' || (nextContext === 'card' && node.type === 'Button')) {
      if (style.cardBtnBg) {
        patchProp({ bgColor: style.cardBtnBg });
        clearStyleKeys('backgroundColor');
      }
      if (style.cardBtnText) {
        patchProp({ textColor: style.cardBtnText });
        clearStyleKeys('color');
      }
      if (typeof style.buttonRadius === 'number') {
        patchProp({ borderRadius: style.buttonRadius });
      }
    }

    if (node.id === 'newsletter_section') {
      if (style.newsletterBg) patchStyle({ backgroundColor: style.newsletterBg });
    }

    if (node.id === 'footer_1' || node.type === 'StoreFooter') {
      if (style.footerBg) patchStyle({ backgroundColor: style.footerBg });
    }

    return {
      ...node,
      props: nextProps,
      ...(nextStyles ? { styles: nextStyles } : {}),
      ...(node.children ? { children: node.children.map((c) => transform(c, nextContext)) } : {}),
    };
  }

  return transform(root, 'root');
}

export type ParsedTemplateImport =
  | { kind: 'document'; title?: string; root: BuilderNode }
  | { kind: 'style'; style: TemplateStyleConfig };

function isBuilderNode(value: unknown): value is BuilderNode {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && typeof v.type === 'string' && typeof v.props === 'object';
}

export function parseImportedTemplateJson(rawText: string): ParsedTemplateImport {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON must be an object.');
  }

  if (isBuilderNode(parsed.root)) {
    return {
      kind: 'document',
      title: typeof parsed.title === 'string' ? parsed.title : undefined,
      root: parsed.root,
    };
  }

  if (
    parsed.page &&
    typeof parsed.page === 'object' &&
    isBuilderNode((parsed.page as Record<string, unknown>).root)
  ) {
    const pageObj = parsed.page as Record<string, unknown>;
    return {
      kind: 'document',
      title: typeof pageObj.title === 'string' ? pageObj.title : undefined,
      root: pageObj.root as BuilderNode,
    };
  }

  if (typeof parsed.treeJson === 'string') {
    const inner = JSON.parse(parsed.treeJson) as unknown;
    if (isBuilderNode(inner)) {
      return {
        kind: 'document',
        title: typeof parsed.title === 'string' ? parsed.title : undefined,
        root: inner,
      };
    }
  }

  if (isBuilderNode(parsed)) {
    return { kind: 'document', root: parsed };
  }

  const styleSource =
    parsed.theme && typeof parsed.theme === 'object'
      ? (parsed.theme as TemplateStyleConfig)
      : parsed.style && typeof parsed.style === 'object'
        ? (parsed.style as TemplateStyleConfig)
        : parsed.colors && typeof parsed.colors === 'object'
          ? (parsed.colors as TemplateStyleConfig)
          : (parsed as TemplateStyleConfig);

  const styleKeys = [
    'pageBg',
    'headerBg',
    'headerText',
    'announcementBg',
    'heroBg',
    'primaryBtnBg',
    'cardBg',
    'cardBtnBg',
    'footerBg',
    'badgeBg',
    'fontFamily',
    'newsletterBg',
  ] as const;

  if (!styleKeys.some((k) => styleSource[k] !== undefined)) {
    throw new Error(
      'Unrecognized JSON format. Provide a Page AST JSON (with "root") or a Custom Style JSON (with fields like "pageBg", "heroBg", "primaryBtnBg", "footerBg").'
    );
  }

  return { kind: 'style', style: styleSource };
}

export function createBlankPageDocument(
  storeSlug: string,
  pageSlug: string,
  title: string
): PageDocument {
  return {
    id: `page_${storeSlug}_${pageSlug}`,
    storeSlug,
    pageSlug,
    title,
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
          id: `hero_${pageSlug}`,
          type: 'Section',
          label: 'Page Hero',
          props: { maxWidth: '1100px' },
          styles: { padding: '64px 24px', backgroundColor: '#f8fafc' },
          children: [
            {
              id: `heading_${pageSlug}`,
              type: 'Heading',
              label: 'Page Title',
              props: {
                text: title,
                level: 'h1',
                align: 'left',
                color: '#0f172a',
                fontSize: 40,
              },
            },
            {
              id: `text_${pageSlug}`,
              type: 'Text',
              label: 'Intro Copy',
              props: {
                text: 'Drag and drop components here or use AI Assistant to design this page.',
                align: 'left',
                color: '#475569',
                fontSize: 16,
              },
              styles: { marginTop: '12px' },
            },
          ],
        },
      ],
    },
  };
}

export function createStarterPageDocument(
  storeSlug: string,
  pageSlug: string,
  title: string
): PageDocument {
  return {
    ...DEFAULT_STOREFRONT_PAGE,
    id: `page_${storeSlug}_${pageSlug}`,
    storeSlug,
    pageSlug,
    title,
    updatedAt: new Date().toISOString(),
  };
}
