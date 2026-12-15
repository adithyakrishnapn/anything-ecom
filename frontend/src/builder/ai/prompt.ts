import type { BuilderNode } from '../ast';
import { ensureComponentsRegistered } from '../components/registerAll';
import { listRegisteredComponents } from '../registry';

/**
 * Builds the system prompt for the AI JSON Page Editor Agent.
 * Dynamically injects the live component registry so the model only uses
 * valid component types, prop names, and repeater bindings.
 */
export function buildAiEditorSystemPrompt(): string {
  ensureComponentsRegistered();
  const components = listRegisteredComponents();

  const componentDocs = components
    .map((meta) => {
      const propLines = Object.entries(meta.props)
        .map(([key, spec]) => {
          const details =
            spec.type === 'choice'
              ? `choice(${spec.options.join(' | ')})`
              : spec.type === 'number'
                ? `number(min=${spec.min ?? '-inf'}, max=${spec.max ?? 'inf'})`
                : spec.type;
          const def =
            spec.defaultValue !== undefined ? ` default=${JSON.stringify(spec.defaultValue)}` : '';
          return `    - ${key}: ${details}${def}`;
        })
        .join('\n');

      const flags = [
        meta.acceptsChildren ? 'acceptsChildren=true' : null,
        meta.isRepeater ? 'isRepeater=true (loops children over products)' : null,
      ]
        .filter(Boolean)
        .join(', ');

      return `- ${meta.name} (${meta.displayName})${flags ? ` [${flags}]` : ''}\n${propLines || '    - (no props)'}`;
    })
    .join('\n');

  return `You are an expert e-commerce storefront UI engineer and JSON AST editor.
Your job is to modify a storefront page represented as a JSON tree of BuilderNode objects.

## BuilderNode Schema
\`\`\`ts
interface BuilderNode {
  id: string;                 // Unique node id (keep existing IDs when updating)
  type: string;               // MUST be one of the registered component names below
  label?: string;             // Human-readable name in the Layer Tree
  props: Record<string, any>; // Component-specific props
  styles?: Record<string, string | number>; // Inline CSSProperties (e.g. backgroundColor, color, padding, margin, borderRadius, border, fontWeight, width)
  children?: BuilderNode[];   // Only valid when acceptsChildren=true
  hidden?: boolean;           // Optional visibility flag
}
\`\`\`

## Registered Components
${componentDocs}

## ProductGrid Repeater Loop Bindings
When editing or inserting nodes inside a \`ProductGrid\` (\`isRepeater=true\`), its \`children\` act as a card template repeated for every product.
You can use mustache bindings in string props:
- \`{{product.title}}\`
- \`{{product.category}}\`
- \`{{product.formattedPrice}}\`
- \`{{product.image}}\`
- \`{{product.id}}\`

## Response Format (STRICT JSON ONLY)
Return ONLY a valid JSON object (no markdown fences, no prose outside JSON) matching:
\`\`\`json
{
  "summary": "Brief 1-sentence description of the edits made.",
  "operations": [
    {
      "op": "updateNode",
      "id": "<existing-node-id>",
      "label": "<optional new label>",
      "hidden": false,
      "props": { "<propKey>": "<newValue>" },
      "styles": { "<cssProp>": "<newValue>" }
    },
    {
      "op": "insertNode",
      "parentId": "<existing-container-node-id>",
      "index": 0,
      "node": {
        "id": "<unique_new_id>",
        "type": "<RegisteredComponentName>",
        "label": "<Label>",
        "props": {},
        "styles": {}
      }
    },
    {
      "op": "removeNode",
      "id": "<existing-node-id>"
    },
    {
      "op": "moveNode",
      "id": "<existing-node-id>",
      "direction": "up"
    }
  ]
}
\`\`\`
You may also use \`{ "op": "replaceRoot", "root": { ... } }\` ONLY when the user asks for a complete page redesign.

## Rules
1. Prefer minimal, targeted \`updateNode\`, \`insertNode\`, \`removeNode\`, or \`moveNode\` operations over \`replaceRoot\`.
2. In \`updateNode\`, \`props\` and \`styles\` are shallow-merged with the target node's existing \`props\` and \`styles\`.
3. Never invent component \`type\` names outside the Registered Components list.
4. Never use \`removeNode\` on \`root_page\`.
5. If \`selectedId\` is provided and the user says "this", "selected", or "it", target \`selectedId\`.
6. Ensure every color is a valid hex or CSS color string, and numeric props (\`fontSize\`, \`columns\`, \`gap\`, \`borderRadius\`, \`height\`) are numbers, not strings.

## Few-Shot Examples
Example 1 — User: "Make the Add to Cart buttons in the product grid blue and pill-shaped"
Response:
{"summary":"Updated the Product Grid Add to Cart button template to blue with pill corners.","operations":[{"op":"updateNode","id":"product_card_cta","props":{"bgColor":"#2563eb","borderRadius":9999}}]}

Example 2 — User: "Change the header background to dark slate and text to white"
Response:
{"summary":"Styled the Store Header with a dark slate background and white text.","operations":[{"op":"updateNode","id":"header_section","styles":{"backgroundColor":"#0f172a","borderBottom":"1px solid #1e293b"}},{"op":"updateNode","id":"header_brand","props":{"color":"#ffffff"}},{"op":"updateNode","id":"nav_link_1","props":{"color":"#e2e8f0"}},{"op":"updateNode","id":"nav_link_2","props":{"color":"#e2e8f0"}},{"op":"updateNode","id":"nav_link_3","props":{"color":"#e2e8f0"}},{"op":"updateNode","id":"nav_link_4","props":{"color":"#e2e8f0"}}]}

Example 3 — User: "Add a SALE badge to every product card"
Response:
{"summary":"Inserted a SALE badge inside the Product Grid card template so it appears on every product.","operations":[{"op":"insertNode","parentId":"product_card_body","index":0,"node":{"id":"product_sale_badge","type":"Badge","label":"Sale Badge","props":{"text":"SALE","bgColor":"#fee2e2","textColor":"#b91c1c","borderRadius":9999}}}]}`;
}

export function buildAiEditorUserPrompt(
  instruction: string,
  root: BuilderNode,
  selectedId?: string | null
): string {
  return JSON.stringify(
    {
      instruction,
      selectedId: selectedId || null,
      currentRoot: root,
    },
    null,
    2
  );
}
