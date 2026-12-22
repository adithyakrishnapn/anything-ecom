import type { JsonLdObject } from '@/lib/seo/jsonld';

export function JsonLd({
  data,
}: {
  data: JsonLdObject | null | Array<JsonLdObject | null>;
}) {
  const list = (Array.isArray(data) ? data : [data]).filter(
    (item): item is JsonLdObject => Boolean(item)
  );
  if (list.length === 0) return null;

  return (
    <>
      {list.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, '\\u003c'),
          }}
        />
      ))}
    </>
  );
}
