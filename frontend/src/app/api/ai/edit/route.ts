import { NextResponse } from 'next/server';
import { findNodeById, type BuilderNode } from '@/builder/ast';
import type { AiEditOperation, AiEditResponse } from '@/builder/ai/applyOperations';
import { buildAiEditorSystemPrompt, buildAiEditorUserPrompt } from '@/builder/ai/prompt';

function extractJsonObject(raw: string): AiEditResponse {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned) as Partial<AiEditResponse>;
  return {
    summary: parsed.summary || 'Applied AI edits.',
    operations: Array.isArray(parsed.operations) ? parsed.operations : [],
  };
}

async function callGemini(systemPrompt: string, userPrompt: string, apiKey: string): Promise<AiEditResponse> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned empty response');
  return { ...extractJsonObject(text), mode: 'gemini' };
}

async function callOpenAi(systemPrompt: string, userPrompt: string, apiKey: string): Promise<AiEditResponse> {
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI API HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenAI returned empty response');
  return { ...extractJsonObject(text), mode: 'openai' };
}

function findFirstByType(node: BuilderNode, type: string): BuilderNode | null {
  if (node.type === type) return node;
  for (const child of node.children ?? []) {
    const found = findFirstByType(child, type);
    if (found) return found;
  }
  return null;
}

function runLocalFallbackAgent(
  instruction: string,
  root: BuilderNode,
  selectedId?: string | null
): AiEditResponse {
  const lower = instruction.toLowerCase();
  const ops: AiEditOperation[] = [];
  const summaryParts: string[] = [];

  const colorMap: Record<string, string> = {
    blue: '#2563eb',
    red: '#dc2626',
    green: '#16a34a',
    emerald: '#059669',
    purple: '#7c3aed',
    amber: '#d97706',
    orange: '#ea580c',
    black: '#0f172a',
    dark: '#0f172a',
    white: '#ffffff',
  };

  const matchedColorEntry = Object.entries(colorMap).find(([name]) => lower.includes(name));

  // Header edits
  if (lower.includes('header') || lower.includes('navbar')) {
    const header = findNodeById(root, 'header_section') || findFirstByType(root, 'StoreNavbar');
    if (header) {
      if (lower.includes('dark') || lower.includes('black')) {
        ops.push({
          op: 'updateNode',
          id: header.id,
          styles: { backgroundColor: '#0f172a', borderBottom: '1px solid #1e293b', color: '#ffffff' },
        });
        for (const id of ['header_brand', 'nav_link_1', 'nav_link_2', 'nav_link_3', 'nav_link_4']) {
          if (findNodeById(root, id)) {
            ops.push({ op: 'updateNode', id, props: { color: '#f8fafc' } });
          }
        }
        summaryParts.push('styled header with dark theme');
      } else if (matchedColorEntry) {
        ops.push({
          op: 'updateNode',
          id: header.id,
          styles: { backgroundColor: matchedColorEntry[1] },
        });
        summaryParts.push(`updated header background to ${matchedColorEntry[0]}`);
      }
    }
  }

  // Product grid columns / button / badge edits
  if (lower.includes('column') || lower.includes('grid')) {
    const grid = findNodeById(root, 'product_grid_1') || findFirstByType(root, 'ProductGrid');
    const colMatch = lower.match(/\b([1-4])\s*col/);
    if (grid && colMatch) {
      ops.push({
        op: 'updateNode',
        id: grid.id,
        props: { columns: Number(colMatch[1]) },
      });
      summaryParts.push(`set Product Grid to ${colMatch[1]} columns`);
    }
  }

  if (lower.includes('badge') && (lower.includes('product') || lower.includes('card'))) {
    const cardBody = findNodeById(root, 'product_card_body');
    if (cardBody) {
      ops.push({
        op: 'insertNode',
        parentId: cardBody.id,
        index: 0,
        node: {
          id: 'product_promo_badge',
          type: 'Badge',
          label: 'Promo Badge',
          props: {
            text: lower.includes('new') ? 'NEW' : 'SALE',
            bgColor: '#fee2e2',
            textColor: '#b91c1c',
            borderRadius: 9999,
          },
        },
      });
      summaryParts.push('added badge to every product card in the loop');
    }
  }

  if (lower.includes('button') || lower.includes('cta') || lower.includes('cart')) {
    const targetBtn =
      (lower.includes('cart') || lower.includes('product')
        ? findNodeById(root, 'product_card_cta')
        : null) ||
      (selectedId ? findNodeById(root, selectedId) : null) ||
      findNodeById(root, 'product_card_cta') ||
      findFirstByType(root, 'Button');

    if (targetBtn && targetBtn.type === 'Button') {
      const nextProps: Record<string, unknown> = {};
      if (matchedColorEntry) nextProps.bgColor = matchedColorEntry[1];
      if (lower.includes('pill') || lower.includes('round')) nextProps.borderRadius = 9999;
      if (Object.keys(nextProps).length > 0) {
        ops.push({ op: 'updateNode', id: targetBtn.id, props: nextProps });
        summaryParts.push(`updated ${targetBtn.label || 'Button'} styling`);
      }
    }
  }

  // Hero heading / announcement text replacement
  const quoted = instruction.match(/["']([^"']+)["']/);
  if (quoted && (lower.includes('heading') || lower.includes('title') || lower.includes('hero'))) {
    const heading = findNodeById(root, 'hero_heading') || findFirstByType(root, 'Heading');
    if (heading) {
      ops.push({ op: 'updateNode', id: heading.id, props: { text: quoted[1] } });
      summaryParts.push(`updated heading text to "${quoted[1]}"`);
    }
  } else if (quoted && selectedId && findNodeById(root, selectedId)) {
    const sel = findNodeById(root, selectedId)!;
    if ('text' in sel.props) {
      ops.push({ op: 'updateNode', id: sel.id, props: { text: quoted[1] } });
      summaryParts.push(`updated selected text to "${quoted[1]}"`);
    } else if ('label' in sel.props) {
      ops.push({ op: 'updateNode', id: sel.id, props: { label: quoted[1] } });
      summaryParts.push(`updated selected label to "${quoted[1]}"`);
    }
  }

  // Hide announcement bar
  if (lower.includes('announcement') && (lower.includes('hide') || lower.includes('remove'))) {
    const ann = findNodeById(root, 'announcement_1') || findFirstByType(root, 'AnnouncementBar');
    if (ann) {
      ops.push({ op: 'updateNode', id: ann.id, hidden: true });
      summaryParts.push('hid Announcement Bar');
    }
  }

  if (ops.length === 0) {
    return {
      summary:
        'Local fallback did not match a rule. Set GEMINI_API_KEY or OPENAI_API_KEY in frontend/.env.local for full natural-language JSON editing, or try: "Make the header dark", "Set product grid to 2 columns", "Make product buttons blue and pill-shaped", or "Add a SALE badge to product cards".',
      operations: [],
      mode: 'local-fallback',
    };
  }

  return {
    summary: `Applied (${summaryParts.join(', ')}) via local fallback. Set GEMINI_API_KEY or OPENAI_API_KEY for full LLM editing.`,
    operations: ops,
    mode: 'local-fallback',
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      instruction?: string;
      root?: BuilderNode;
      selectedId?: string | null;
    };

    if (!body.instruction?.trim() || !body.root) {
      return NextResponse.json(
        { error: 'instruction and root are required.' },
        { status: 400 }
      );
    }

    const systemPrompt = buildAiEditorSystemPrompt();
    const userPrompt = buildAiEditorUserPrompt(body.instruction, body.root, body.selectedId);

    const geminiKey = process.env.GEMINI_API_KEY;
    const openAiKey = process.env.OPENAI_API_KEY;

    if (geminiKey) {
      const result = await callGemini(systemPrompt, userPrompt, geminiKey);
      return NextResponse.json(result);
    }

    if (openAiKey) {
      const result = await callOpenAi(systemPrompt, userPrompt, openAiKey);
      return NextResponse.json(result);
    }

    const fallback = runLocalFallbackAgent(body.instruction, body.root, body.selectedId);
    return NextResponse.json(fallback);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'AI edit failed' },
      { status: 500 }
    );
  }
}
