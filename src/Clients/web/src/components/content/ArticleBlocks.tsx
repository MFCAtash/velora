import type { ArticleBlockDto } from '../../api/sdk';

/**
 * Safe structured block renderer for public articles (F6/6B, C1).
 *
 * Every block is mapped to a fixed React element; text is always rendered as text and no
 * raw HTML injection is involved. Unknown block types are skipped so a newer server payload
 * never breaks the reader.
 */
interface ArticleBlocksProps {
  blocks: ArticleBlockDto[];
}

function isSafeImageUrl(value: string | null): value is string {
  const url = (value ?? '').trim();
  if (!url) return false;
  if (url.startsWith('/media/processed/')) return !url.includes('..') && !url.includes('\\');
  return /^https:\/\//i.test(url);
}

function BlockSource({ source }: { source: string | null }) {
  const value = source?.trim();
  if (!value) return null;
  return <p className="article-block-source">{value}</p>;
}

function renderBlock(block: ArticleBlockDto, index: number) {
  const text = block.text?.trim() ?? '';
  const items = (block.items ?? []).map((item) => item.trim()).filter(Boolean);

  switch (block.type) {
    case 'paragraph':
      if (!text) return null;
      return <p key={index}>{text}</p>;
    case 'heading': {
      if (!text) return null;
      return block.level === 3 ? <h3 key={index}>{text}</h3> : <h2 key={index}>{text}</h2>;
    }
    case 'quote':
      if (!text) return null;
      return (
        <blockquote key={index} className="article-quote">
          <p>{text}</p>
          <BlockSource source={block.source} />
        </blockquote>
      );
    case 'callout':
      if (!text) return null;
      return (
        <aside key={index} className="article-callout">
          {block.label?.trim() ? <strong>{block.label.trim()}</strong> : null}
          <p>{text}</p>
        </aside>
      );
    case 'list':
      if (items.length === 0) return null;
      return (
        <ul key={index} className="article-list">
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{item}</li>
          ))}
        </ul>
      );
    case 'steps':
      if (items.length === 0) return null;
      return (
        <ol key={index} className="article-steps">
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{item}</li>
          ))}
        </ol>
      );
    case 'timeline':
      if (items.length === 0) return null;
      return (
        <ol key={index} className="article-timeline">
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{item}</li>
          ))}
        </ol>
      );
    case 'metrics':
      if (items.length === 0) return null;
      return (
        <section key={index} className="article-metrics" aria-label={block.label?.trim() || undefined}>
          {block.label?.trim() ? <strong>{block.label.trim()}</strong> : null}
          <ul>
            {items.map((item, itemIndex) => (
              <li key={itemIndex}>{item}</li>
            ))}
          </ul>
        </section>
      );
    case 'image': {
      if (!isSafeImageUrl(block.mediaUrl)) return null;
      const alt = block.mediaAlt?.trim() ?? '';
      if (!alt) return null;
      return (
        <figure key={index} className="article-figure">
          <img src={block.mediaUrl} alt={alt} loading="lazy" decoding="async" />
          {block.caption?.trim() ? <figcaption>{block.caption.trim()}</figcaption> : null}
        </figure>
      );
    }
    default:
      return null;
  }
}

export function ArticleBlocks({ blocks }: ArticleBlocksProps) {
  return <div className="article-body">{blocks.map((block, index) => renderBlock(block, index))}</div>;
}
