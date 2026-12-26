#!/usr/bin/env python3
"""
Generate a crisp, dependency-free SVG architecture diagram for anything-ecom.

Usage:
    python scripts/generate_architecture.py
    pnpm run docs:architecture
"""

from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "docs" / "architecture.svg"

WIDTH = 1280
HEIGHT = 960


def box(
    x: int,
    y: int,
    w: int,
    h: int,
    title: str,
    subtitle_lines: list[str],
    fill: str = "#111318",
    stroke: str = "#2A2F3A",
    accent: str = "#FFFFFF",
    badge: str | None = None,
    badge_bg: str = "#1F2937",
    badge_fg: str = "#E5E7EB",
) -> str:
    parts = [
        f'<g>',
        f'  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>',
        f'  <rect x="{x}" y="{y}" width="5" height="{h}" rx="2.5" fill="{accent}" opacity="0.9"/>',
        f'  <text x="{x + 18}" y="{y + 28}" fill="#F9FAFB" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="14" font-weight="700">{escape(title)}</text>',
    ]
    if badge:
        bw = max(56, len(badge) * 7 + 16)
        bx = x + w - bw - 12
        by = y + 12
        parts.append(
            f'  <rect x="{bx}" y="{by}" width="{bw}" height="20" rx="10" fill="{badge_bg}"/>'
        )
        parts.append(
            f'  <text x="{bx + bw / 2}" y="{by + 14}" text-anchor="middle" fill="{badge_fg}" font-family="JetBrains Mono, Consolas, monospace" font-size="10.5" font-weight="600">{escape(badge)}</text>'
        )

    cy = y + 50
    for line in subtitle_lines:
        parts.append(
            f'  <text x="{x + 18}" y="{cy}" fill="#9CA3AF" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11.5">{escape(line)}</text>'
        )
        cy += 17

    parts.append("</g>")
    return "\n".join(parts)


def group_frame(
    x: int,
    y: int,
    w: int,
    h: int,
    label: str,
    stroke: str = "#2A2F3A",
    fill: str = "#0B0D12",
    label_color: str = "#9CA3AF",
) -> str:
    return "\n".join(
        [
            f'<g>',
            f'  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16" fill="{fill}" stroke="{stroke}" stroke-width="1.5" stroke-dasharray="6 4"/>',
            f'  <text x="{x + 20}" y="{y + 24}" fill="{label_color}" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" letter-spacing="1.2">{escape(label.upper())}</text>',
            f'</g>',
        ]
    )


def arrow(
    x1: int,
    y1: int,
    x2: int,
    y2: int,
    label: str = "",
    color: str = "#6B7280",
    dashed: bool = False,
    label_dx: int = 0,
    label_dy: int = -8,
) -> str:
    dash = ' stroke-dasharray="5 4"' if dashed else ""
    parts = [
        f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="1.6"{dash} marker-end="url(#arrow-{color.lstrip("#")})"/>'
    ]
    if label:
        mx = (x1 + x2) / 2 + label_dx
        my = (y1 + y2) / 2 + label_dy
        lw = max(54, len(label) * 6.4 + 12)
        parts.append(
            f'<rect x="{mx - lw / 2}" y="{my - 11}" width="{lw}" height="17" rx="5" fill="#09090B" stroke="#27272A" stroke-width="1"/>'
        )
        parts.append(
            f'<text x="{mx}" y="{my + 1}" text-anchor="middle" fill="#D1D5DB" font-family="JetBrains Mono, Consolas, monospace" font-size="9.5">{escape(label)}</text>'
        )
    return "\n".join(parts)


def build_svg() -> str:
    marker_colors = ["6B7280", "38BDF8", "34D399", "F59E0B", "A78BFA"]
    defs = [
        "<defs>",
        '  <linearGradient id="bg-grad" x1="0" y1="0" x2="1" y2="1">',
        '    <stop offset="0%" stop-color="#050507"/>',
        '    <stop offset="100%" stop-color="#0B0E14"/>',
        "  </linearGradient>",
    ]
    for c in marker_colors:
        defs.append(
            f'  <marker id="arrow-{c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">'
            f'<path d="M 0 1 L 10 5 L 0 9 z" fill="#{c}"/>'
            f"</marker>"
        )
    defs.append("</defs>")

    body = [
        f'<rect width="{WIDTH}" height="{HEIGHT}" fill="url(#bg-grad)"/>',
        # Header
        '<text x="48" y="48" fill="#FFFFFF" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="24" font-weight="800">anything-ecom Architecture</text>',
        '<text x="48" y="70" fill="#9CA3AF" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13">Control-plane / Data-plane multi-tenant e-commerce builder with isolated store databases &amp; S3 asset storage</text>',
        # Legend
        '<rect x="850" y="32" width="382" height="36" rx="10" fill="#111318" stroke="#27272A"/>',
        '<circle cx="872" cy="50" r="4.5" fill="#38BDF8"/><text x="884" y="54" fill="#D1D5DB" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11">Control / App</text>',
        '<circle cx="976" cy="50" r="4.5" fill="#34D399"/><text x="988" y="54" fill="#D1D5DB" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11">DB / Storage</text>',
        '<circle cx="1078" cy="50" r="4.5" fill="#A78BFA"/><text x="1090" y="54" fill="#D1D5DB" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11">Multi-Tenant</text>',
        '<circle cx="1174" cy="50" r="4.5" fill="#F59E0B"/><text x="1186" y="54" fill="#D1D5DB" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11">AI Server</text>',
        # Clients
        box(
            48,
            106,
            1184,
            72,
            "Merchants & Shoppers (Browser)",
            [
                "Login / Sign Up (/login)   •   Stores Dashboard (/dashboard)   •   Setup & Templates (/dashboard/stores/[slug]/setup)   •   Visual Studio (/studio)   •   Public Storefronts (/store/[slug])"
            ],
            fill="#111318",
            stroke="#2E3645",
            accent="#FFFFFF",
            badge="HTTPS / HTTP",
            badge_bg="#1E293B",
            badge_fg="#E2E8F0",
        ),
        # Control Plane Group
        group_frame(
            48,
            218,
            516,
            554,
            "Control Plane (Host / App Layer)",
            stroke="#1E3A5F",
            fill="#080D14",
            label_color="#38BDF8",
        ),
        box(
            74,
            258,
            464,
            132,
            "frontend/ — Next.js 15 (App Router)",
            [
                "• Auth pages & HttpOnly session cookie (ae_session)",
                "• Stores dashboard & blank/template setup flow",
                "• AST visual studio, AI page edit, SEO & TipTap blog",
                "• /api/templates/apply uploads template assets to bucket",
            ],
            accent="#38BDF8",
            badge=":3002",
            badge_bg="#0C4A6E",
            badge_fg="#BAE6FD",
        ),
        box(
            74,
            436,
            464,
            142,
            "backend/ — Arri RPC API",
            [
                "• Auth RPCs: /auth/signup, /auth/login, /auth/me",
                "• Store RPCs: /stores/provision, /stores/listByCustomer",
                "• Content RPCs: /pages/*, /catalog/*, /seo/*, /blog/*",
                "• Media RPC: /stores/uploadAsset (SeaweedFS S3)",
                "• Request logger & HMAC-signed session tokens",
            ],
            accent="#38BDF8",
            badge=":3001",
            badge_bg="#0C4A6E",
            badge_fg="#BAE6FD",
        ),
        box(
            74,
            622,
            464,
            126,
            "Local PostgreSQL — anythingecom",
            [
                "Managed with Drizzle ORM (pnpm run db:push / db:studio)",
                "• users (id, name, email, password_hash, customer_id)",
                "• stores (user_id, store_slug, store_name, store_ref,",
                "          db_name, service_url, custom_domain, status)",
            ],
            accent="#34D399",
            badge=":5432",
            badge_bg="#064E3B",
            badge_fg="#A7F3D0",
        ),
        # Data Plane Group (Docker)
        group_frame(
            606,
            218,
            626,
            554,
            "Data Plane Shard — backend-service (Docker Compose)",
            stroke="#3B2F63",
            fill="#0B0914",
            label_color="#A78BFA",
        ),
        box(
            632,
            258,
            574,
            72,
            "baas-nginx — API Gateway",
            [
                "Routes /api/control/* → control   •   /rest/v1/* → rest   •   /storage/v1/* → storage   •   /admin"
            ],
            accent="#A78BFA",
            badge=":80",
            badge_bg="#3B0764",
            badge_fg="#E9D5FF",
        ),
        box(
            632,
            364,
            182,
            96,
            "baas-control",
            [
                "Provision isolated DBs,",
                "API keys & store schemas",
                "Control Plane API",
            ],
            accent="#A78BFA",
            badge=":8082",
            badge_bg="#3B0764",
            badge_fg="#E9D5FF",
        ),
        box(
            828,
            364,
            182,
            96,
            "baas-rest",
            [
                "PostgREST-compatible",
                "multi-tenant REST API",
                "X-Store-Ref routing",
            ],
            accent="#A78BFA",
            badge=":8080",
            badge_bg="#3B0764",
            badge_fg="#E9D5FF",
        ),
        box(
            1024,
            364,
            182,
            96,
            "baas-storage",
            [
                "Streaming S3-compatible",
                "object storage API",
                "storefront-assets bucket",
            ],
            accent="#A78BFA",
            badge=":8081",
            badge_bg="#3B0764",
            badge_fg="#E9D5FF",
        ),
        box(
            632,
            502,
            378,
            66,
            "baas-pgbouncer — Transaction Pooler",
            ["SCRAM-SHA-256 auth pooling across isolated store DBs"],
            accent="#F59E0B",
            badge=":6432",
            badge_bg="#78350F",
            badge_fg="#FDE68A",
        ),
        box(
            1024,
            502,
            182,
            116,
            "baas-seaweedfs",
            [
                "S3-compatible",
                "object storage",
                "Template & uploaded",
                "store media assets",
            ],
            accent="#34D399",
            badge=":8333",
            badge_bg="#064E3B",
            badge_fg="#A7F3D0",
        ),
        box(
            632,
            598,
            378,
            150,
            "baas-postgres — PostgreSQL 17",
            [
                "• platform_meta: customers, projects, stores",
                "  (store_ref), project_api_keys, storage_objects",
                "• Isolated DB per store (proj_<ref>):",
                "  pages, page_snapshots, catalog_categories,",
                "  catalog_products, catalog_orders, store_config,",
                "  seo_settings, blog_posts, redirects",
            ],
            accent="#34D399",
            badge=":5433",
            badge_bg="#064E3B",
            badge_fg="#A7F3D0",
        ),
        box(
            1024,
            634,
            182,
            56,
            "baas-valkey",
            ["Rate limiting & cache"],
            accent="#F59E0B",
            badge=":6380",
            badge_bg="#78350F",
            badge_fg="#FDE68A",
        ),
        box(
            1024,
            702,
            182,
            46,
            "Monitoring",
            ["Prometheus + Grafana"],
            accent="#6B7280",
        ),
        # Local AI Image Editing Server (below Data Plane & Control Plane)
        group_frame(
            48,
            792,
            1184,
            122,
            "Local AI Image Editing Service — ai-server/ (Python venv, pnpm run ai)",
            stroke="#78350F",
            fill="#120E06",
            label_color="#F59E0B",
        ),
        box(
            74,
            828,
            410,
            70,
            "ai-server/main.py — FastAPI (PixForge)",
            [
                "Background removal (rembg), smart crop, shadow,",
                "aspect ratios, auto-enhance, WebP/PNG/JPEG",
            ],
            accent="#F59E0B",
            badge=":8090",
            badge_bg="#78350F",
            badge_fg="#FDE68A",
        ),
        box(
            514,
            828,
            340,
            70,
            "ai-server/models/ (gitignored)",
            [
                "Local ONNX cache via U2NET_HOME:",
                "u2netp (~4.7MB)  •  silueta (~43MB)  •  u2net (~176MB)",
            ],
            accent="#F59E0B",
            badge="ONNX",
            badge_bg="#78350F",
            badge_fg="#FDE68A",
        ),
        box(
            884,
            828,
            322,
            70,
            "ai-server/.venv/ (gitignored)",
            [
                "Setup: pnpm run setup:ai",
                "fastapi, uvicorn, pillow, rembg, onnxruntime",
            ],
            accent="#6B7280",
            badge="Python",
        ),
        # Arrows
        arrow(306, 178, 306, 256, "HTTP", "#38BDF8", label_dx=34, label_dy=0),
        arrow(306, 390, 306, 434, "Arri RPC", "#38BDF8", label_dx=46, label_dy=0),
        arrow(306, 578, 306, 620, "Drizzle / pg", "#34D399", label_dx=54, label_dy=0),
        arrow(
            538,
            492,
            630,
            294,
            "HTTP /api/control, /rest, /storage",
            "#A78BFA",
            label_dx=-2,
            label_dy=-18,
        ),
        '<path d="M 74 340 L 24 340 L 24 863 L 72 863" fill="none" stroke="#F59E0B" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#arrow-F59E0B)"/>',
        '<rect x="10" y="592" width="32" height="106" rx="5" fill="#09090B" stroke="#78350F" stroke-width="1"/>',
        '<text x="29" y="645" text-anchor="middle" fill="#FDE68A" font-family="JetBrains Mono, Consolas, monospace" font-size="9.5" transform="rotate(-90 29 645)">/api/ai/image</text>',
        arrow(484, 863, 512, 863, "", "#F59E0B"),
        arrow(854, 863, 882, 863, "", "#6B7280"),
        arrow(723, 330, 723, 362, "", "#A78BFA"),
        arrow(919, 330, 919, 362, "", "#A78BFA"),
        arrow(1115, 330, 1115, 362, "", "#A78BFA"),
        arrow(723, 460, 723, 500, "", "#F59E0B"),
        arrow(919, 460, 919, 500, "", "#F59E0B"),
        arrow(821, 568, 821, 596, "", "#34D399"),
        arrow(1115, 460, 1115, 500, "", "#34D399"),
        # Footer note
        '<text x="48" y="942" fill="#6B7280" font-family="JetBrains Mono, Consolas, monospace" font-size="10.5">Generated by scripts/generate_architecture.py  •  Run: pnpm run docs:architecture  •  Add more Data Plane Shards via stores.service_url</text>',
    ]

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" '
        f'width="{WIDTH}" height="{HEIGHT}" role="img" aria-label="anything-ecom Architecture Diagram">\n'
        + "\n".join(defs)
        + "\n"
        + "\n".join(body)
        + "\n</svg>\n"
    )


def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(build_svg(), encoding="utf-8")
    print(f"Generated architecture diagram: {OUT_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
