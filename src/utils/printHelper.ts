export type DocumentPrintFormat = 'a4' | 'ticket80' | 'ticket58';

/**
 * Prints a React-rendered DOM element directly via a clean isolated iframe.
 * This completely prevents blank first/last pages caused by `h-screen`,
 * `overflow: hidden`, modal overlays, or CSS named `@page` switching.
 * Zero raw HTML injection is used: nodes are cloned with `document.importNode`.
 */
export function printElementDirectly(
  element: HTMLElement | null,
  format: DocumentPrintFormat,
  documentTitle: string
): boolean {
  if (!element) {
    window.print();
    return false;
  }

  const existing = document.getElementById('farmacia-print-iframe');
  if (existing) {
    existing.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'farmacia-print-iframe';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  document.body.appendChild(iframe);

  const iframeWin = iframe.contentWindow;
  const iframeDoc = iframeWin?.document;
  if (!iframeWin || !iframeDoc) {
    iframe.remove();
    window.print();
    return false;
  }

  iframeDoc.open();
  iframeDoc.close();
  iframeDoc.title = documentTitle;

  const pageCss =
    format === 'ticket58'
      ? `@page { size: 58mm auto; margin: 2mm; }`
      : format === 'ticket80'
      ? `@page { size: 80mm auto; margin: 3mm; }`
      : `@page { size: A4 portrait; margin: 10mm; }`;

  const bodyWidthCss =
    format === 'ticket58'
      ? 'width: 54mm; max-width: 54mm; margin: 0 auto;'
      : format === 'ticket80'
      ? 'width: 74mm; max-width: 74mm; margin: 0 auto;'
      : 'width: 100%; max-width: 100%; margin: 0;';

  // Copy active stylesheets (Tailwind v4 dev <style> and prod <link>)
  const styleNodes = Array.from(
    document.head.querySelectorAll('style, link[rel="stylesheet"]')
  );
  const loadPromises: Array<Promise<void>> = [];

  for (const node of styleNodes) {
    const clonedStyle = iframeDoc.importNode(node, true);
    if (clonedStyle.tagName.toLowerCase() === 'link') {
      loadPromises.push(
        new Promise<void>((resolve) => {
          clonedStyle.addEventListener('load', () => resolve(), { once: true });
          clonedStyle.addEventListener('error', () => resolve(), { once: true });
        })
      );
    }
    iframeDoc.head.appendChild(clonedStyle);
  }

  // Override app shell height/overflow locks and enforce exact single @page size
  const printOverrides = iframeDoc.createElement('style');
  printOverrides.textContent = `
    ${pageCss}
    html, body {
      height: auto !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: visible !important;
      background: #ffffff !important;
      color: #000000 !important;
      font-family: Arial, Helvetica, sans-serif !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .print-frame-container {
      ${bodyWidthCss}
      padding: 0 !important;
      background: #ffffff !important;
      color: #000000 !important;
      display: block !important;
    }
    .print-page-a4,
    .print-page-ticket80,
    .print-page-ticket58 {
      page: auto !important;
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 !important;
      background: #ffffff !important;
    }
    table { page-break-inside: auto; border-collapse: collapse; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    .pdf-avoid-break { page-break-inside: avoid; break-inside: avoid; }
    .pdf-section { page-break-inside: auto; break-inside: auto; }
  `;
  iframeDoc.head.appendChild(printOverrides);

  // Clone React's already-rendered DOM safely (no innerHTML / raw HTML strings)
  const wrapper = iframeDoc.createElement('div');
  wrapper.className = 'print-frame-container';
  const clonedContent = iframeDoc.importNode(element, true);
  wrapper.appendChild(clonedContent);
  iframeDoc.body.appendChild(wrapper);

  let printed = false;
  const executePrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframeWin.focus();
      iframeWin.print();
    } catch {
      window.print();
    } finally {
      window.setTimeout(() => {
        iframe.remove();
      }, 1500);
    }
  };

  if (loadPromises.length > 0) {
    Promise.race([
      Promise.all(loadPromises),
      new Promise<void>((resolve) => window.setTimeout(resolve, 450)),
    ]).then(() => {
      iframeWin.requestAnimationFrame(() => {
        iframeWin.requestAnimationFrame(executePrint);
      });
    });
  } else {
    iframeWin.requestAnimationFrame(() => {
      iframeWin.requestAnimationFrame(executePrint);
    });
  }

  return true;
}
