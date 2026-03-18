"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "./code-block";
import { cn } from "@/lib/utils";
import type { Components } from "react-markdown";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

/**
 * Rich markdown renderer with GFM support.
 * Code fences are rendered as Claude-like CodeBlock components.
 */
export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  const components: Components = {
    code({ className: codeClassName, children, ...props }) {
      const match = /language-(\w+)/.exec(codeClassName || "");
      const codeString = String(children).replace(/\n$/, "");

      // Inline code
      if (!match) {
        return (
          <code
            className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8125rem] text-foreground"
            {...props}
          >
            {children}
          </code>
        );
      }

      // Fenced code block
      return <CodeBlock code={codeString} language={match[1]} />;
    },

    // Links
    a({ children, href, ...props }) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-4 hover:text-primary/80"
          {...props}
        >
          {children}
        </a>
      );
    },

    // Tables
    table({ children, ...props }) {
      return (
        <div className="my-4 overflow-x-auto rounded-lg border">
          <table className="w-full text-sm" {...props}>
            {children}
          </table>
        </div>
      );
    },
    th({ children, ...props }) {
      return (
        <th
          className="border-b bg-muted/50 px-4 py-2 text-left font-semibold"
          {...props}
        >
          {children}
        </th>
      );
    },
    td({ children, ...props }) {
      return (
        <td className="border-b px-4 py-2" {...props}>
          {children}
        </td>
      );
    },

    // Block elements
    blockquote({ children, ...props }) {
      return (
        <blockquote
          className="my-3 border-l-4 border-primary/30 pl-4 italic text-muted-foreground"
          {...props}
        >
          {children}
        </blockquote>
      );
    },
    hr() {
      return <hr className="my-6 border-border" />;
    },

    // Lists
    ul({ children, ...props }) {
      return (
        <ul className="my-2 ml-6 list-disc space-y-1" {...props}>
          {children}
        </ul>
      );
    },
    ol({ children, ...props }) {
      return (
        <ol className="my-2 ml-6 list-decimal space-y-1" {...props}>
          {children}
        </ol>
      );
    },

    // Headings
    h1({ children, ...props }) {
      return (
        <h1 className="mb-4 mt-6 text-2xl font-bold tracking-tight" {...props}>
          {children}
        </h1>
      );
    },
    h2({ children, ...props }) {
      return (
        <h2 className="mb-3 mt-5 text-xl font-semibold tracking-tight" {...props}>
          {children}
        </h2>
      );
    },
    h3({ children, ...props }) {
      return (
        <h3 className="mb-2 mt-4 text-lg font-semibold" {...props}>
          {children}
        </h3>
      );
    },

    // Paragraphs
    p({ children, ...props }) {
      return (
        <p className="my-2 leading-7" {...props}>
          {children}
        </p>
      );
    },
  };

  return (
    <div
      className={cn(
        "prose prose-neutral dark:prose-invert max-w-none",
        "text-foreground",
        className
      )}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
