'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Undo2,
} from 'lucide-react';

export function TiptapEditor({
  value,
  storeSlug,
  onChange,
}: {
  value: string;
  storeSlug: string;
  onChange: (html: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer' },
      }),
      Image,
    ],
    content: value || '<p></p>',
    editorProps: {
      attributes: {
        class:
          'min-h-[260px] px-4 py-3 text-xs leading-relaxed text-neutral-100 focus:outline-none [&_a]:text-blue-400 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-neutral-600 [&_blockquote]:pl-3 [&_blockquote]:text-neutral-300 [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-bold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-sm [&_h3]:font-semibold [&_img]:my-3 [&_img]:max-h-64 [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5',
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange(instance.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value || '<p></p>', { emitUpdate: false });
    }
  }, [value, editor]);

  function handleAddLink() {
    if (!editor) return;
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Enter URL (e.g. /store/demo-store or https://...)', prev || '/');
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  }

  async function handleImageFile(file: File) {
    if (!editor) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('storeSlug', storeSlug);
      const res = await fetch('/api/upload', { method: 'POST', body: form });
      const data = (await res.json()) as { url?: string };
      if (res.ok && data.url) {
        const alt = window.prompt('Image alt text (important for SEO):', file.name.replace(/\.[^.]+$/, '')) || '';
        editor.chain().focus().setImage({ src: data.url, alt }).run();
      }
    } finally {
      setUploading(false);
    }
  }

  if (!editor) {
    return (
      <div className="min-h-[260px] rounded-xl border border-neutral-800 bg-[#141414] p-4 text-xs text-neutral-500">
        Loading rich text editor...
      </div>
    );
  }

  const btnCls = (active?: boolean) =>
    `rounded-md p-1.5 transition ${
      active
        ? 'bg-white text-black'
        : 'text-neutral-400 hover:bg-[#1E1E1E] hover:text-white'
    }`;

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-800 bg-[#141414]">
      <div className="flex flex-wrap items-center gap-1 border-b border-neutral-800 bg-[#111111] px-2.5 py-2">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnCls(editor.isActive('bold'))}
          title="Bold"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnCls(editor.isActive('italic'))}
          title="Italic"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btnCls(editor.isActive('heading', { level: 2 }))}
          title="Heading 2"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btnCls(editor.isActive('heading', { level: 3 }))}
          title="Heading 3"
        >
          <Heading3 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btnCls(editor.isActive('bulletList'))}
          title="Bullet List"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={btnCls(editor.isActive('orderedList'))}
          title="Numbered List"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btnCls(editor.isActive('blockquote'))}
          title="Blockquote"
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleAddLink}
          className={btnCls(editor.isActive('link'))}
          title="Insert Link"
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className={btnCls(false)}
          title="Upload Image"
        >
          <ImagePlus className="h-3.5 w-3.5" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleImageFile(file);
            e.target.value = '';
          }}
        />
        <div className="mx-1 h-4 w-px bg-neutral-800" />
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          className={btnCls(false)}
          title="Undo"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          className={btnCls(false)}
          title="Redo"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
        {uploading && <span className="ml-2 text-[10px] text-neutral-400">Uploading...</span>}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
