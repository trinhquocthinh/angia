import { Fragment } from 'react';
import type { LegalBlock, LegalInline } from '../../domain/parseLegalMarkdown';

function InlineTokens({ tokens }: { tokens: LegalInline[] }) {
  return (
    <>
      {tokens.map((token, index) => {
        if (token.type === 'strong') return <strong key={index}>{token.value}</strong>;
        if (token.type === 'email') {
          return (
            <a key={index} className="legal-reader-inline-link" href={`mailto:${token.value}`}>
              {token.value}
            </a>
          );
        }
        return <Fragment key={index}>{token.value}</Fragment>;
      })}
    </>
  );
}

function LegalTable({ headers, rows }: { headers: LegalInline[][]; rows: LegalInline[][][] }) {
  return (
    <div className="legal-reader-table-wrap">
      <table className="legal-reader-table">
        <thead>
          <tr>
            {headers.map((cell, index) => (
              <th key={index} scope="col">
                <InlineTokens tokens={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>
                  <InlineTokens tokens={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LegalReaderBlocks({ blocks }: { blocks: LegalBlock[] }) {
  return (
    <article className="legal-reader-article">
      {blocks.map((block, index) => {
        if (block.type === 'h2') {
          return (
            <h2 key={index} id={block.id}>
              {block.text}
            </h2>
          );
        }
        if (block.type === 'h3') return <h3 key={index}>{block.text}</h3>;
        if (block.type === 'ul') {
          return (
            <ul key={index}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  <InlineTokens tokens={item} />
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === 'table') {
          return <LegalTable key={index} headers={block.headers} rows={block.rows} />;
        }
        return (
          <p key={index}>
            {block.lines.map((line, lineIndex) => (
              <Fragment key={lineIndex}>
                {lineIndex > 0 && <br />}
                <InlineTokens tokens={line} />
              </Fragment>
            ))}
          </p>
        );
      })}
    </article>
  );
}
