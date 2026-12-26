/**
 * PDF generation for Purchase Orders and Rate Comparisons.
 *
 * jsPDF is imported on demand — the same pattern the Excel export already uses —
 * so it stays out of the initial bundle and only downloads when someone actually
 * exports something.
 */

import { COMPANY } from '../config/company.js';
import { comparisonView, lineFor } from '../config/rateComparison.js';

const fmtDate = (d) => {
  if (!d) return '—';
  const x = new Date(d);
  return isNaN(x.getTime())
    ? '—'
    : `${String(x.getDate()).padStart(2, '0')}-${String(x.getMonth() + 1).padStart(2, '0')}-${x.getFullYear()}`;
};

// jsPDF's core fonts are Latin-1, so a literal ₹ renders as a black box.
// "Rs." is the readable, dependency-free alternative.
const money = (n) =>
  `Rs. ${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const BRAND = [180, 83, 9];       // amber-700
const INK = [31, 41, 55];
const MUTED = [107, 114, 128];

const loadPdf = async () => {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  return { jsPDF, autoTable };
};

/** Shared header block: company mark, document title, reference number. */
const drawHeader = (doc, { title, reference, date, accent }) => {
  doc.setFillColor(...accent);
  doc.rect(0, 0, 210, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('OmTrax', 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Relocation · HR · Purchase', 14, 17.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, 196, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(reference || '', 196, 18, { align: 'right' });
  if (date) doc.text(fmtDate(date), 196, 22.5, { align: 'right' });

  doc.setTextColor(...INK);
};

/** Two-column key/value block used for vendor and terms panels. */
// `wrap` (MIR sheets only): long values continue on further lines and the
// panel grows to fit, instead of one line that could run into its label.
const drawPanel = (doc, { x, y, w, heading, rows, wrap = false }) => {
  if (wrap) return drawWrappedPanel(doc, { x, y, w, heading, rows });
  doc.setFillColor(249, 250, 251);
  doc.setDrawColor(229, 231, 235);
  const h = 8 + rows.length * 5.2;
  doc.roundedRect(x, y, w, h, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(heading.toUpperCase(), x + 3, y + 5);

  doc.setFontSize(8.5);
  rows.forEach(([label, value], i) => {
    const ly = y + 10.5 + i * 5.2;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...MUTED);
    doc.text(String(label), x + 3, ly);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...INK);
    doc.text(String(value ?? '—'), x + w - 3, ly, { align: 'right' });
  });

  return y + h;
};

const drawWrappedPanel = (doc, { x, y, w, heading, rows }) => {
  const LINE = 3.8;
  doc.setFontSize(8.5);
  const laid = rows.map(([label, value]) => {
    doc.setFont('helvetica', 'normal');
    const room = Math.max(24, w - 9 - doc.getTextWidth(String(label)));
    doc.setFont('helvetica', 'bold');
    return { label: String(label), lines: doc.splitTextToSize(String(value ?? '-'), room) };
  });
  const h = 8 + laid.reduce((sum, r) => sum + 5.2 + (r.lines.length - 1) * LINE, 0);
  doc.setFillColor(249, 250, 251);
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(heading.toUpperCase(), x + 3, y + 5);
  doc.setFontSize(8.5);
  let ly = y + 10.5;
  laid.forEach(({ label, lines }) => {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...MUTED);
    doc.text(label, x + 3, ly);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...INK);
    lines.forEach((line, k) => doc.text(line, x + w - 3, ly + k * LINE, { align: 'right' }));
    ly += 5.2 + (lines.length - 1) * LINE;
  });
  return y + h;
};

const drawFooter = (doc, note) => {
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(229, 231, 235);
    doc.line(14, 283, 196, 283);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(note, 14, 288);
    doc.text(`Page ${i} of ${pages}`, 196, 288, { align: 'right' });
    doc.text(`Generated ${fmtDate(new Date())}`, 105, 288, { align: 'center' });
  }
};

// ---------------------------------------------------------------------------
// Purchase Order
// ---------------------------------------------------------------------------
//
// Laid out after the reference document src/assets/PO Format.docx. The PO is
// printed onto the company's PHYSICAL letterhead, so it deliberately carries no
// digital header, logo or footer band, and the top of every page is left clear.

// Page geometry in mm. A4 is 210 x 297.
const PO_PAGE = {
  // The reference keeps Word's 25.4 mm top margin plus six blank 9 pt lines
  // (~23 mm) above its first line of text: about 50 mm clear for the
  // pre-printed letterhead. Every page reserves it, since each is printed on
  // letterhead. Raise this if your letterhead is taller.
  top: 50,
  // Content stops 20 mm above the page edge; the page number (multi-page
  // orders only) sits in that strip. Raise this if your letterhead has a footer.
  bottom: 297 - 20,
  left: 20,
  right: 190,
  width: 170,
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 18-Aug-2026, as the reference writes dates
const fmtPoDate = (d) => {
  if (!d) return '—';
  const x = new Date(d);
  return isNaN(x.getTime())
    ? '—'
    : `${String(x.getDate()).padStart(2, '0')}-${MONTHS[x.getMonth()]}-${x.getFullYear()}`;
};

// Plain Indian-grouped figures, as the reference prints them. Money always
// carries two decimals so a column of amounts reads consistently.
const amount = (n) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantity = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });

// "A", "A & B", "A, B & C" — for the Subject line
const joinNames = (names) =>
  (names.length <= 1 ? (names[0] || '') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`);

const setType = (doc, { size = 10, style = 'normal' } = {}) => {
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  doc.setTextColor(0, 0, 0);
};

// jsPDF has no underline option, so draw the rule the reference uses by hand
const underline = (doc, text, x, y, align = 'left') => {
  const w = doc.getTextWidth(text);
  const start = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(start, y + 0.9, start + w, y + 0.9);
};

/**
 * Lay out a Purchase Order and return the jsPDF document, without saving it.
 * Split from the download so the layout can be rendered and checked outside a
 * browser.
 *
 * @param {Object} po a purchase order with its vendor populated
 * @param {{ jsPDF: Function, autoTable: Function }} libs
 */
export const buildPurchaseOrderPdf = (po, { jsPDF, autoTable }) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const vendor = po.vendor && typeof po.vendor === 'object' ? po.vendor : {};
  const lineHeight = (size) => size * 0.3528 * doc.getLineHeightFactor();
  // jsPDF positions text by its baseline, so the first line sits a cap-height
  // below the reserved area — otherwise the tops of the letters would rise
  // into the letterhead space.
  const firstBaseline = PO_PAGE.top + 4.5;
  let y = firstBaseline;

  // Start a fresh page — letterhead space reserved again — when the next block
  // would otherwise run into the bottom margin.
  const ensure = (space) => {
    if (y + space > PO_PAGE.bottom) {
      doc.addPage();
      y = firstBaseline;
    }
  };

  // Bordered black grid, as in the reference. Its page margins keep table rows
  // that spill onto a new page below the letterhead too.
  const grid = {
    theme: 'grid',
    styles: {
      font: 'helvetica', fontSize: 9.5, textColor: 0, lineColor: 0, lineWidth: 0.2,
      cellPadding: 1.8, valign: 'middle', overflow: 'linebreak', fillColor: [255, 255, 255],
    },
    margin: {
      top: PO_PAGE.top, bottom: 297 - PO_PAGE.bottom,
      left: PO_PAGE.left, right: 210 - PO_PAGE.right,
    },
    rowPageBreak: 'avoid',
  };

  // --- Reference number and date --------------------------------------------
  setType(doc, { size: 10.5, style: 'bold' });
  doc.text(`Purchase Order No. : ${po.poNumber || '—'}`, PO_PAGE.left, y);
  y += 5.5;
  doc.text(`Date : ${fmtPoDate(po.poDate)}`, PO_PAGE.right, y, { align: 'right' });
  // Traceability back to the approval that authorised this order
  if (po.rateComparisonNumber) {
    setType(doc, { size: 8.5 });
    doc.text(`Ref. Rate Comparison : ${po.rateComparisonNumber}`, PO_PAGE.left, y);
  }
  y += 10;

  // --- Title ----------------------------------------------------------------
  setType(doc, { size: 14, style: 'bold' });
  doc.text('PURCHASE ORDER', 105, y, { align: 'center' });
  underline(doc, 'PURCHASE ORDER', 105, y, 'center');
  y += 9;

  // --- Vendor contact -------------------------------------------------------
  setType(doc, { size: 10, style: 'bold' });
  doc.text(`Vendor Mobile No. : ${vendor.phone || '—'}`, PO_PAGE.left, y);
  y += 5;
  doc.text(`Vendor Email Id : ${po.vendorEmail || vendor.email || '—'}`, PO_PAGE.left, y);
  y += 3.5;

  // --- Vendor / Bill To / Ship To -------------------------------------------
  // A PO is addressed to the business; the legal (PAN) name follows it when
  // the two differ, so neither is lost.
  const legalName = po.vendorName || vendor.vendorName;
  const tradingName = vendor.companyName;
  const vendorNameCell = tradingName && legalName
    && tradingName.trim().toLowerCase() !== legalName.trim().toLowerCase()
    ? `${tradingName}\n(${legalName})`
    : (tradingName || legalName || '—');
  const vendorAddress = [
    vendor.address,
    vendor.city,
    [vendor.state, vendor.pincode].filter(Boolean).join(' - '),
  ].filter(Boolean).join(', ') || '—';

  autoTable(doc, {
    ...grid,
    styles: { ...grid.styles, fontSize: 9, cellPadding: 1.4 },
    startY: y,
    body: [
      ['Vendor Name', vendorNameCell, 'Bill To', COMPANY.displayName, 'Ship To', COMPANY.displayName],
      ['Vendor Address', vendorAddress, 'Branch Address', COMPANY.billing.address,
        'Shipping Address', po.deliveryLocation || '—'],
      ['Vendor GST No.', po.vendorGst || vendor.gstNumber || '—', 'Branch GST No.',
        COMPANY.billing.gstNumber, 'Branch GST No.', COMPANY.billing.gstNumber],
    ],
    columnStyles: {
      0: { cellWidth: 21, fontStyle: 'bold' },
      1: { cellWidth: 36 },
      2: { cellWidth: 20, fontStyle: 'bold' },
      3: { cellWidth: 37 },
      4: { cellWidth: 20, fontStyle: 'bold' },
      5: { cellWidth: 36 },
    },
  });
  y = doc.lastAutoTable.finalY + 7;

  // --- Salutation and subject -----------------------------------------------
  ensure(26);
  setType(doc, { size: 10.5, style: 'bold' });
  doc.text('Dear Sir,', PO_PAGE.left, y);
  y += 5;
  doc.text('We are pleased to award you the order of the following :', PO_PAGE.left, y);
  y += 7.5;

  const items = po.items || [];
  const itemNames = [...new Set(items.map((l) => String(l.itemName || '').trim()).filter(Boolean))];
  // The reference names the materials in the Subject. Listing every one on a
  // long order would push the item table off the first page, so the first
  // three are named and the rest counted.
  const SUBJECT_NAMES = 3;
  const named = itemNames.slice(0, SUBJECT_NAMES);
  const others = itemNames.length - named.length;
  const subjectItems = others > 0
    ? `${named.join(', ')} & ${others} other item${others === 1 ? '' : 's'}`
    : joinNames(named);
  const subjectLines = doc.splitTextToSize(
    `Subject :: Purchase Order of ${subjectItems || 'Materials'}:-`, PO_PAGE.width
  );
  ensure(subjectLines.length * lineHeight(10.5) + 4);
  subjectLines.forEach((ln, i) => {
    const ly = y + i * lineHeight(10.5);
    doc.text(ln, PO_PAGE.left, ly);
    underline(doc, ln, PO_PAGE.left, ly);
  });
  y += subjectLines.length * lineHeight(10.5) + 3;

  // --- Items ----------------------------------------------------------------
  // "Specification" is the per-item description, which only older purchase
  // orders carry. An always-empty column would look broken, so it appears only
  // when at least one line has one.
  const hasSpec = items.some((l) => String(l.description || '').trim());
  const head = hasSpec
    ? ['Item', 'Specification', 'Qty', 'Units', 'Rate (Rs.)', 'Total (Rs.)']
    : ['Item', 'Qty', 'Units', 'Rate (Rs.)', 'Total (Rs.)'];
  const widths = hasSpec ? [38, 40, 18, 18, 26, 30] : [78, 18, 18, 26, 30];
  const body = items.map((l) => [
    l.itemName || '—',
    ...(hasSpec ? [l.description || '—'] : []),
    quantity(l.quantity),
    l.unit || '—',
    amount(l.rate),
    amount(l.amount),
  ]);

  // Totals sit in the same grid, under the Total column
  const label = (content, bold = false) => ({
    content, colSpan: head.length - 1, styles: { halign: 'right', fontStyle: bold ? 'bold' : 'normal' },
  });
  const figure = (content, bold = false) => ({
    content, styles: { halign: 'center', fontStyle: bold ? 'bold' : 'normal' },
  });
  // "10", "2.5" — a percentage as written on the order
  const pct = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  // A discount shows its percentage and amount, then the taxable amount GST is
  // charged on. Orders saved before percentages hold a fixed amount. With no
  // discount the block is exactly as before.
  const discountRows = po.discount
    ? [
        [label(po.discountPercent != null ? `Discount @ ${pct(po.discountPercent)}%` : 'Discount'), figure(`- ${amount(po.discount)}`)],
        [label('Taxable Amount'), figure(amount(Math.max(0, (po.subTotal || 0) - po.discount)))],
      ]
    : [];
  const foot = [
    [label('Sub Total'), figure(amount(po.subTotal))],
    ...discountRows,
    [label(`GST @ ${pct(po.taxPercent)}%`), figure(amount(po.taxAmount))],
    [label('Grand Total', true), figure(amount(po.totalAmount), true)],
  ];

  autoTable(doc, {
    ...grid,
    startY: y,
    head: [head],
    body,
    foot,
    // A long order stays readable across pages, with totals only at the end
    showHead: 'everyPage',
    showFoot: 'lastPage',
    headStyles: {
      fontStyle: 'bold', halign: 'center', fillColor: [255, 255, 255],
      textColor: 0, lineColor: 0, lineWidth: 0.2,
    },
    footStyles: { fillColor: [255, 255, 255], textColor: 0, lineColor: 0, lineWidth: 0.2 },
    bodyStyles: { halign: 'center', cellPadding: 1.6 },
    columnStyles: Object.fromEntries(widths.map((w, i) => [i, { cellWidth: w }])),
  });
  y = doc.lastAutoTable.finalY + 8;

  // --- Payment terms & conditions -------------------------------------------
  ensure(lineHeight(11.5) + 12);
  setType(doc, { size: 11.5, style: 'bold' });
  doc.text('Payment Terms & Condition:-', PO_PAGE.left, y);
  y += 6;

  setType(doc, { size: 10.5, style: 'bold' });
  const paragraph = (text) => {
    const lines = doc.splitTextToSize(String(text), PO_PAGE.width);
    ensure(lines.length * lineHeight(10.5));
    doc.text(lines, PO_PAGE.left, y);
    y += lines.length * lineHeight(10.5) + 1.5;
  };
  if (po.paymentTerms) paragraph(po.paymentTerms);
  if (po.expectedDeliveryDate) paragraph(`Expected Delivery Date : ${fmtPoDate(po.expectedDeliveryDate)}`);
  y += 2;

  // Point-wise terms. Older purchase orders hold a single free-text block
  // instead, so that is split into lines and numbered the same way.
  const termPoints = (po.terms && po.terms.length)
    ? po.terms
    : (po.termsAndConditions || '')
        .split(/\r?\n/)
        .map((t) => t.replace(/^\s*\d+[.)]\s*/, '').trim())
        .filter(Boolean);

  setType(doc, { size: 10, style: 'bold' });
  termPoints.forEach((term, i) => {
    const lines = doc.splitTextToSize(String(term), PO_PAGE.width - 8);
    ensure(lines.length * lineHeight(10) + 1.5);
    doc.text(`${i + 1}.`, PO_PAGE.left + 1, y);
    doc.text(lines, PO_PAGE.left + 8, y);
    y += lines.length * lineHeight(10) + 1;
  });

  // --- Signatory ------------------------------------------------------------
  // Kept together on one page, with room between the two lines for a
  // signature and the company stamp.
  const SIGNATURE_GAP = 18;
  y += 5;
  ensure(SIGNATURE_GAP + 1);
  setType(doc, { size: 10, style: 'bold' });
  doc.text(`For ${COMPANY.legalName}`, PO_PAGE.right, y, { align: 'right' });
  doc.text('Authorized Signatory', PO_PAGE.right, y + SIGNATURE_GAP, { align: 'right' });

  // Page numbers only when the order runs past one page
  const pages = doc.internal.getNumberOfPages();
  if (pages > 1) {
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      setType(doc, { size: 8 });
      doc.text(`${po.poNumber || 'Purchase Order'}   Page ${i} of ${pages}`, 105, PO_PAGE.bottom + 7, { align: 'center' });
    }
  }

  return doc;
};

/**
 * Build and download a Purchase Order PDF, ready to print on letterhead.
 * @param {Object} po a populated purchase order
 */
export const exportPurchaseOrderPdf = async (po) => {
  const libs = await loadPdf();
  const doc = buildPurchaseOrderPdf(po, libs);
  doc.save(`${String(po.poNumber || 'PurchaseOrder').replace(/[\\/]/g, '-')}.pdf`);
};

// ---------------------------------------------------------------------------
// Rate Comparison
// ---------------------------------------------------------------------------

// Content stops here so nothing runs into the footer rule at 283 mm
const RC_PAGE_BOTTOM = 276;

/**
 * Lay out a Rate Comparison and return the jsPDF document, without saving it.
 * Handles one item (the original single-material layout) and several items
 * quoted by several vendors.
 *
 * @param {Object} rc a populated rate comparison
 * @param {{ jsPDF: Function, autoTable: Function }} libs
 */
export const buildRateComparisonPdf = (rc, { jsPDF, autoTable }) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const { items, quotations: quotes } = comparisonView(rc);
  const multi = items.length > 1;

  drawHeader(doc, {
    title: 'RATE COMPARISON',
    reference: rc.comparisonNumber,
    date: rc.comparisonDate,
    accent: BRAND,
  });

  let y = 34;
  const ensure = (height) => {
    if (y + height > RC_PAGE_BOTTOM) {
      doc.addPage();
      y = 20;
    }
  };

  const leftEnd = drawPanel(doc, {
    x: 14, y, w: 88, heading: 'Requirement',
    rows: multi
      ? [
          ['Items', `${items.length} items`],
          ['Vendors', String(quotes.length)],
          ['Date', fmtDate(rc.comparisonDate)],
          ['Prepared By', rc.createdByName || rc.createdBy?.name],
        ]
      : [
          ['Material', items[0]?.itemName || rc.materialName],
          ['Quantity', `${items[0]?.requiredQuantity ?? '—'} ${items[0]?.unit || ''}`.trim()],
          ['Date', fmtDate(rc.comparisonDate)],
          ['Prepared By', rc.createdByName || rc.createdBy?.name],
        ],
  });

  const statusLabel = {
    draft: 'Draft', pending_approval: 'Pending Approval', approved: 'Approved',
    rejected: 'Rejected', sent_back: 'Sent Back', cancelled: 'Cancelled',
  }[rc.status] || rc.status;

  const rightEnd = drawPanel(doc, {
    x: 108, y, w: 88, heading: 'Status',
    rows: [
      ['Status', statusLabel],
      ['Submitted By', rc.submittedByName || '—'],
      ['Submitted On', fmtDate(rc.submittedAt)],
      ['Recommended', rc.selectedVendorName || 'Not selected'],
      ['Purchase Order', rc.poNumber || '—'],
    ],
  });

  y = Math.max(leftEnd, rightEnd) + 6;

  // No longer collected; still printed for comparisons created before the change
  if (rc.materialDescription) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    const lines = doc.splitTextToSize(`Specification: ${rc.materialDescription}`, 182);
    doc.text(lines, 14, y);
    y += lines.length * 4 + 3;
    doc.setTextColor(...INK);
  }

  const table = {
    theme: 'grid',
    headStyles: { fillColor: BRAND, textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: INK, valign: 'middle' },
    margin: { left: 14, right: 14, top: 20, bottom: 297 - RC_PAGE_BOTTOM },
    rowPageBreak: 'avoid',
  };

  const sectionTitle = (label) => {
    ensure(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(label, 14, y);
    doc.setTextColor(...INK);
    y += 2;
  };

  // Vendors whose totals are comparable: those that quoted every item
  const quotedAll = (q) => items.every((it) => lineFor(q, it._id));
  const priced = quotes.filter((q) => (q.totalAmount || 0) > 0);
  const complete = priced.filter(quotedAll);
  const pool = complete.length ? complete : priced;
  const lowest = pool.length ? Math.min(...pool.map((q) => q.totalAmount)) : null;
  const selected = quotes.find((q) => q.isSelected);

  if (!multi) {
    // One item: the original vendor-by-vendor table
    const item = items[0];
    autoTable(doc, {
      ...table,
      startY: y,
      head: [['#', 'Vendor', 'Rate', 'GST', 'Tax Amt', 'Delivery Time', 'Total', '']],
      body: quotes.map((q, i) => {
        const line = item ? lineFor(q, item._id) : null;
        return [
          i + 1,
          q.vendorName || '—',
          line ? money(line.quotedRate) : '—',
          line ? `${line.taxPercent || 0}%` : '—',
          money(q.taxAmount),
          (line && line.deliveryTime) || '—',
          money(q.totalAmount),
          [q.isSelected ? 'Selected' : '', lowest != null && q.totalAmount === lowest ? 'Lowest' : '']
            .filter(Boolean).join(' / '),
        ];
      }),
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        2: { cellWidth: 24, halign: 'right' },
        3: { cellWidth: 14, halign: 'center' },
        4: { cellWidth: 24, halign: 'right' },
        5: { cellWidth: 26, halign: 'center' },
        6: { cellWidth: 27, halign: 'right', fontStyle: 'bold' },
        7: { cellWidth: 22, halign: 'center', fontSize: 7.5 },
      },
      // Tint the recommended row so the Director's eye lands on it first
      didParseCell: (data) => {
        if (data.section === 'body' && quotes[data.row.index]?.isSelected) {
          data.cell.styles.fillColor = [254, 243, 199];
        }
      },
    });
    y = doc.lastAutoTable.finalY + 6;
  } else {
    // --- Items ------------------------------------------------------------
    sectionTitle('ITEMS');
    autoTable(doc, {
      ...table,
      startY: y,
      head: [['#', 'Item', 'Required Qty', 'Unit']],
      body: items.map((it, i) => [i + 1, it.itemName || '—', String(it.requiredQuantity ?? '—'), it.unit || '—']),
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        2: { cellWidth: 30, halign: 'right' },
        3: { cellWidth: 26, halign: 'center' },
      },
    });
    y = doc.lastAutoTable.finalY + 7;

    // --- Vendor totals ------------------------------------------------------
    sectionTitle('VENDOR SUMMARY');
    autoTable(doc, {
      ...table,
      startY: y,
      head: [['#', 'Vendor', 'Items Quoted', 'Base Amount', 'Tax Amt', 'Total', '']],
      body: quotes.map((q, i) => {
        const count = items.filter((it) => lineFor(q, it._id)).length;
        return [
          i + 1,
          q.vendorName || '—',
          `${count} of ${items.length}`,
          money(q.baseAmount),
          money(q.taxAmount),
          money(q.totalAmount),
          [
            q.isSelected ? 'Selected' : '',
            lowest != null && pool.includes(q) && q.totalAmount === lowest ? 'Lowest' : '',
            count < items.length ? 'Incomplete' : '',
          ].filter(Boolean).join(' / '),
        ];
      }),
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        2: { cellWidth: 22, halign: 'center' },
        3: { cellWidth: 28, halign: 'right' },
        4: { cellWidth: 25, halign: 'right' },
        5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
        6: { cellWidth: 27, halign: 'center', fontSize: 7.5 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && quotes[data.row.index]?.isSelected) {
          data.cell.styles.fillColor = [254, 243, 199];
        }
      },
    });
    y = doc.lastAutoTable.finalY + 7;

    // --- Item by item, every vendor side by side ---------------------------
    sectionTitle('ITEM-WISE COMPARISON');
    const rowMeta = [];
    const body = [];
    items.forEach((it) => {
      const offers = quotes.map((q) => lineFor(q, it._id)).filter(Boolean);
      const itemLowest = offers.length > 1 ? Math.min(...offers.map((l) => l.totalAmount)) : null;
      quotes.forEach((q, vi) => {
        const line = lineFor(q, it._id);
        const row = [];
        if (vi === 0) {
          row.push({
            content: `${it.itemName || '—'}\n${it.requiredQuantity ?? '—'} ${it.unit || ''}`.trim(),
            rowSpan: quotes.length,
            styles: { fontStyle: 'bold', valign: 'middle', fillColor: [255, 255, 255] },
          });
        }
        row.push(
          q.vendorName || '—',
          line ? money(line.quotedRate) : '—',
          line ? `${line.taxPercent || 0}%` : '—',
          line ? money(line.totalAmount) : '—',
          (line && line.deliveryTime) || '—',
          (line && line.paymentTerms) || '—',
          line
            ? [q.isSelected ? 'Selected' : '', itemLowest != null && line.totalAmount === itemLowest ? 'Lowest' : ''].filter(Boolean).join(' / ')
            : 'Not quoted',
        );
        body.push(row);
        rowMeta.push({ selected: !!q.isSelected });
      });
    });

    autoTable(doc, {
      ...table,
      startY: y,
      head: [['Item', 'Vendor', 'Rate', 'GST', 'Total', 'Delivery Time', 'Payment Terms', '']],
      body,
      headStyles: { ...table.headStyles, fontSize: 8 },
      bodyStyles: { ...table.bodyStyles, fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 32 },
        1: { cellWidth: 30 },
        2: { cellWidth: 20, halign: 'right' },
        3: { cellWidth: 12, halign: 'center' },
        4: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
        5: { cellWidth: 22 },
        7: { cellWidth: 17, halign: 'center', fontSize: 7 },
      },
      didParseCell: (data) => {
        if (data.section !== 'body' || data.column.index === 0) return;
        if (rowMeta[data.row.index]?.selected) data.cell.styles.fillColor = [254, 243, 199];
      },
    });
    y = doc.lastAutoTable.finalY + 6;
  }

  // Analysis the Director would otherwise have to do by eye
  if (selected && lowest != null) {
    const missing = items.filter((it) => !lineFor(selected, it._id)).map((it) => it.itemName);
    const premium = +(selected.totalAmount - lowest).toFixed(2);
    const isLowest = !missing.length && premium <= 0;
    const scope = multi ? ' for all items' : '';
    const message = missing.length
      ? `Recommended vendor ${selected.vendorName} has not quoted: ${missing.join(', ')}.`
      : isLowest
        ? `Recommended vendor ${selected.vendorName} is also the lowest quote${scope} at ${money(selected.totalAmount)}.`
        : `Recommended vendor ${selected.vendorName} at ${money(selected.totalAmount)} is ${money(premium)} above the lowest quote${scope}.`;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const lines = doc.splitTextToSize(message, 176);
    const h = 6 + lines.length * 4;
    ensure(h + 5);
    doc.setFillColor(...(isLowest ? [236, 253, 245] : [254, 249, 195]));
    doc.setDrawColor(...(isLowest ? [167, 243, 208] : [253, 224, 71]));
    doc.roundedRect(14, y, 182, h, 1.5, 1.5, 'FD');
    doc.setTextColor(...INK);
    doc.text(lines, 17, y + 6.8);
    y += h + 5;
  }

  if (rc.comparisonRemarks) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const lines = doc.splitTextToSize(rc.comparisonRemarks, 182);
    ensure(5 + lines.length * 4 + 4);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MUTED);
    doc.text("PURCHASE TEAM'S REASONING", 14, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...INK);
    doc.text(lines, 14, y + 5);
    y += 5 + lines.length * 4 + 4;
  }

  if (rc.directorReview?.decision) {
    doc.setFontSize(8.5);
    const remarkLines = rc.directorReview.remarks ? doc.splitTextToSize(rc.directorReview.remarks, 182) : [];
    ensure(14 + remarkLines.length * 4);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MUTED);
    doc.text('DIRECTOR DECISION', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(
      `${statusLabel} by ${rc.directorReview.reviewedByName || '—'} on ${fmtDate(rc.directorReview.reviewedAt)}`,
      14, y + 5
    );
    if (remarkLines.length) {
      doc.setFontSize(8.5);
      doc.text(remarkLines, 14, y + 10);
      y += remarkLines.length * 4;
    }
    y += 14;
  }

  // Approval block, for a printed sign-off
  let signY = Math.max(y + 8, 250);
  if (signY + 6 > RC_PAGE_BOTTOM) {
    doc.addPage();
    signY = 40;
  }
  doc.setDrawColor(156, 163, 175);
  doc.line(14, signY, 74, signY);
  doc.line(136, signY, 196, signY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('Prepared By (Purchase)', 14, signY + 4.5);
  doc.text('Approved By (Director)', 136, signY + 4.5);

  drawFooter(doc, 'This is a computer-generated rate comparison.');
  return doc;
};

/**
 * Build and download a Rate Comparison PDF, formatted for the Director's review.
 * @param {Object} rc a populated rate comparison
 */
export const exportRateComparisonPdf = async (rc) => {
  const libs = await loadPdf();
  const doc = buildRateComparisonPdf(rc, libs);
  doc.save(`${String(rc.comparisonNumber || 'RateComparison').replace(/[\\/]/g, '-')}.pdf`);
};

// ---------------------------------------------------------------------------
// MIR sheets (Dispatch / Return)
// ---------------------------------------------------------------------------

const MIR_BLUE = [29, 78, 216];   // blue-700 — Dispatch
const MIR_VIOLET = [109, 40, 217]; // violet-700 — Return
const MIR_BOTTOM = 270;            // content stops here, clear of the footer

const qtyText = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });
const pdfText = (s) => String(s ?? '').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, (c) => ({ '\u2013': '-', '\u2014': '-', '\u00D7': 'x', '\u2019': "'", '\u2018': "'", '\u201C': '"', '\u201D': '"' }[c] || ''));

/**
 * Lay out a Dispatch or Return MIR sheet on A4 and return the jsPDF document.
 * Long sheets continue onto further pages with the table header repeated.
 *
 * @param {Object} mir the sheet, with `job` populated (as GET /api/mir/:id returns it)
 * @param {{ jsPDF: Function, autoTable: Function }} libs
 */
export const buildMirPdf = (mir, { jsPDF, autoTable }) => {
  const isReturn = mir.type === 'return';
  const accent = isReturn ? MIR_VIOLET : MIR_BLUE;
  const job = mir.job || {};
  const jobNo = pdfText(mir.jobNumber);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  drawHeader(doc, { title: isReturn ? 'RETURN MIR' : 'DISPATCH MIR', reference: mir.mirNumber, date: mir.createdAt, accent });

  // Company identity
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(COMPANY.legalName, 14, 33);
  const nameWidth = doc.getTextWidth(COMPANY.legalName);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(COMPANY.billing.address, 14, 37.5);
  // Job Numbers are typed by Co-ordination and may be long: name it here only
  // when it fits beside the company name (the Job Profile panel always has it)
  const sheetKind = `Material ${isReturn ? 'Return' : 'Issue'} Sheet`;
  const subtitle = `${sheetKind} against Job Number ${jobNo}`;
  doc.text(doc.getTextWidth(subtitle) <= 182 - nameWidth - 6 ? subtitle : sheetKind, 196, 33, { align: 'right' });

  // Job and sheet panels
  const top = 42;
  const left = drawPanel(doc, { x: 14, y: top, w: 89, heading: 'Job Profile', wrap: true, rows: [
    ['Job Number', jobNo],
    ['Client', pdfText(job.clientName)],
    ['Origin', pdfText(job.origin)],
    ['Destination', pdfText(job.destination)],
    ['Job Start Date', fmtDate(job.startDate)],
  ] });
  const right = drawPanel(doc, { x: 107, y: top, w: 89, heading: isReturn ? 'Return Sheet' : 'Dispatch Sheet', wrap: true, rows: [
    [isReturn ? 'Return MIR No.' : 'MIR No.', mir.mirNumber],
    ...(isReturn ? [['Against Dispatch MIR', mir.dispatchMirNumber || '-']] : []),
    [isReturn ? 'Return Date' : 'MIR Date', fmtDate(mir.createdAt)],
    ['Prepared By', pdfText(mir.createdByName) || '-'],
    ['Status', ({ pending: 'Pending', partially_dispatched: 'Partly Dispatched', dispatched: 'Dispatched', partially_confirmed: 'Partly Confirmed', confirmed: 'Confirmed' })[mir.status] || mir.status],
  ] });
  let y = Math.max(left, right) + 6;

  // Materials
  const head = isReturn
    ? ['#', 'Material', 'Location', 'Unit', 'Dispatched', 'Prev.\nReturned', 'Return\nQty', 'Received\n(Usable)', 'Damaged', 'Missing']
    : ['#', 'Material', 'Location', 'Unit', 'Requested', 'Dispatched', 'Pending'];
  const body = mir.items.map((i, n) => (isReturn
    ? [n + 1, pdfText(i.itemName), pdfText(i.locationName), i.unit || '-', qtyText(i.dispatchedSnapshot), qtyText(i.previouslyReturned), qtyText(i.returnQuantity),
      i.status === 'confirmed' ? qtyText(i.usableQuantity) : '-', i.status === 'confirmed' ? qtyText(i.damagedQuantity) : '-', i.status === 'confirmed' ? qtyText(i.missingQuantity) : '-']
    : [n + 1, pdfText(i.itemName) + (i.remarks ? `\n${pdfText(i.remarks)}` : ''), pdfText(i.locationName), i.unit || '-', qtyText(i.requestedQuantity), qtyText(i.dispatchedQuantity),
      qtyText(Math.max(0, (i.requestedQuantity || 0) - (i.dispatchedQuantity || 0)))]));
  const widths = isReturn ? [8, 37, 24, 12, 18, 17, 15, 17, 18, 16] : [8, 62, 32, 18, 21, 21, 20];
  autoTable(doc, {
    startY: y,
    head: [head],
    body,
    theme: 'grid',
    showHead: 'everyPage',
    margin: { left: 14, right: 14, bottom: 297 - MIR_BOTTOM },
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.6, textColor: INK, lineColor: [209, 213, 219], lineWidth: 0.15, valign: 'middle' },
    headStyles: { fillColor: accent, textColor: 255, fontStyle: 'bold', halign: 'center', fontSize: isReturn ? 7.5 : 8 },
    columnStyles: Object.fromEntries(widths.map((w, i) => [i, { cellWidth: w, halign: i >= 3 ? 'right' : (i === 0 ? 'center' : 'left') }])),
  });
  y = doc.lastAutoTable.finalY + 6;

  const ensure = (h) => { if (y + h > MIR_BOTTOM) { doc.addPage(); y = 20; } };

  // Warehouse confirmations
  const confirmations = isReturn
    ? mir.items.filter((i) => i.status === 'confirmed').map((i) => [fmtDate(i.confirmedAt), pdfText(i.itemName),
      `Usable ${qtyText(i.usableQuantity)}${i.damagedQuantity ? `, damaged ${qtyText(i.damagedQuantity)}` : ''}${i.missingQuantity ? `, missing ${qtyText(i.missingQuantity)}` : ''}`,
      pdfText(i.confirmedByName), pdfText(i.confirmRemarks)])
    : mir.items.flatMap((i) => (i.dispatches || []).map((d) => [fmtDate(d.dispatchDate || d.at), pdfText(i.itemName), `${qtyText(d.quantity)} ${i.unit || ''}`, pdfText(d.byName), pdfText(d.remarks)]));
  ensure(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text('Warehouse Confirmation', 14, y);
  y += 2;
  if (confirmations.length) {
    autoTable(doc, {
      startY: y,
      head: [['Date', 'Material', isReturn ? 'Received' : 'Dispatched', 'Confirmed By', 'Remarks']],
      body: confirmations,
      theme: 'grid',
      margin: { left: 14, right: 14, bottom: 297 - MIR_BOTTOM },
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.3, textColor: INK, lineColor: [209, 213, 219], lineWidth: 0.15 },
      headStyles: { fillColor: [243, 244, 246], textColor: INK, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 50 }, 2: { cellWidth: 38 }, 3: { cellWidth: 32 } },
    });
    y = doc.lastAutoTable.finalY + 6;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text('Not yet confirmed by the Warehouse.', 14, y + 4);
    y += 10;
  }

  // Remarks
  if (mir.remarks) {
    const lines = doc.splitTextToSize(pdfText(mir.remarks), 176);
    ensure(10 + lines.length * 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text('Remarks / Work Details', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(lines, 14, y + 5);
    y += 8 + lines.length * 4;
  }

  // Signatures
  ensure(30);
  y += 4;
  // Sheets are raised by the Warehouse; those from before the move, by Purchase
  const prepared = ['admin', 'director'].includes(mir.createdByRole) ? 'Prepared By'
    : `Prepared By (${(mir.createdByDepartment || 'purchase') === 'warehouse' ? 'Warehouse' : 'Purchase'})`;
  const boxes = isReturn
    ? [[prepared, mir.createdByName], ['Received By (Warehouse)', ''], ['Authorised Signatory', '']]
    : [[prepared, mir.createdByName], ['Issued By (Warehouse)', ''], ['Received By (Site)', '']];
  boxes.forEach(([label, name], i) => {
    const x = 14 + i * 61;
    doc.setDrawColor(209, 213, 219);
    doc.roundedRect(x, y, 56, 24, 1.5, 1.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(label, x + 3, y + 5);
    doc.line(x + 3, y + 17, x + 53, y + 17);
    if (name) { doc.setTextColor(...INK); doc.text(pdfText(name), x + 3, y + 21); }
  });

  // The footer note must stay clear of the centred "Generated" date
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const note = `OmTrax CRM · ${mir.mirNumber} · Job ${jobNo}`;
  drawFooter(doc, doc.getTextWidth(note) <= 66 ? note : `OmTrax CRM · ${mir.mirNumber}`);
  return doc;
};

/**
 * Download an MIR sheet as PDF, or open it in a new tab to view / print.
 * @param {Object} mir as GET /api/mir/:id returns it
 * @param {{ open?: boolean }} options
 */
export const exportMirPdf = async (mir, { open = false } = {}) => {
  const libs = await loadPdf();
  const doc = buildMirPdf(mir, libs);
  // Job Numbers may hold / and spaces, which cannot go in a file name
  const safe = (v) => String(v || '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  const name = `${safe(mir.mirNumber)}_${safe(mir.jobNumber) || 'job'}.pdf`;
  if (open) {
    const url = doc.output('bloburl');
    const win = window.open(url, '_blank');
    if (!win) doc.save(name); // pop-up blocked: download instead
    return;
  }
  doc.save(name);
};

// --- Budgeted Cost Sheet -----------------------------------------------------

const CS_ROSE = [190, 18, 60];      // rose-700, the Co-ordination colour (and the pink printed form)
const CS_TINT = [255, 241, 242];    // rose-50 — section rows
const CS_BOTTOM = 278;      // last line content may reach — the footer rule is at 283
const csAmount = (n) => (n === null || n === undefined || n === ''
  ? '' : Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// The Revenue box of a cost sheet; returns where the next block starts
const drawCsRevenue = (doc, sheet, y, ensure) => {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const details = sheet.revenueDetails ? doc.splitTextToSize(pdfText(sheet.revenueDetails), 174) : [];
  const revH = details.length ? 9 + details.length * 3.6 : 9;
  y = ensure(revH);
  doc.setDrawColor(209, 213, 219);
  doc.roundedRect(14, y, 182, revH, 1.5, 1.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text('Revenue :', 18, y + 5.8);
  doc.text(sheet.revenueAmount === null || sheet.revenueAmount === undefined ? '-' : money(sheet.revenueAmount), 40, y + 5.8);
  if (details.length) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(details, 18, y + 10.5);
  }
  return y + revH + 3.5;
};

// Who the job is allotted to, as the Job Profile records it
const csAllotted = (a) => {
  if (a?.type === 'branch') return `Branch - ${pdfText(a.branchName) || '-'}`;
  if (a?.type === 'vendor') return `Vendor - ${pdfText(a.vendorName) || '-'}`;
  return '-';
};

const CS_STAGE = { estimate: 'With Co-ordination (Estimated Cost)', actual: 'With Operations (Actual Cost)', completed: 'Completed' };
const csSubmitted = (what, name, at) => (at ? `${what} submitted by ${pdfText(name) || '-'} on ${fmtDate(at)}` : `${what}: not submitted yet`);

/**
 * Lay out a job's Budgeted Cost Sheet on A4, following the printed OM TRAX
 * form: job details, the cost sections with Estimated Cost and Actual Cost,
 * totals, Revenue (only when `showRevenue`) and the Sales / Operations /
 * Accounts / Director signatures. Only the sections passed are printed —
 * sectionsFor(sheet, allocation type) leaves out the lines a Vendor job does
 * not have — and a section heading (e.g. Branch Cost) carries no amount.
 *
 * @param {{ job: Object, sheet: Object, sections: Array, showRevenue: boolean }} data
 *   the job, its saved sheet (as the API returns it), the sheet's sections
 *   (config/costSheet sectionsFor) and whether this user may see Revenue
 * @param {{ jsPDF: Function, autoTable: Function }} libs
 */
export const buildCostSheetPdf = ({ job, sheet, sections, showRevenue = false }, { jsPDF, autoTable }) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const jobNo = pdfText(job.jobNumber);
  drawHeader(doc, { title: 'BUDGETED COST SHEET', reference: `Job ${jobNo}`.slice(0, 60), date: sheet.sheetDate, accent: CS_ROSE });

  // Company identity, as on the printed form
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(COMPANY.legalName, 14, 33);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(`CIN NO: ${COMPANY.cin}`, 14, 37.5);
  doc.text(COMPANY.billing.address, 14, 41.5);
  doc.text('OM TRAX .02', 196, 33, { align: 'right' });

  const lift = { yes: 'Yes', no: 'No' }[sheet.liftAvailable] || '-';
  const liftBy = { omt: 'OMT', outsource: 'Outsource' }[sheet.liftArrangement] || '-';
  const v = (x) => pdfText(x) || '-';
  const top = 46;
  const left = drawPanel(doc, { x: 14, y: top, w: 89, heading: 'Job Details', wrap: true, rows: [
    ['Date', fmtDate(sheet.sheetDate)],
    ['Job No.', jobNo],
    ['Sales Person', v(sheet.salesPerson)],
    ['Operation Person', v(sheet.operationPerson)],
    ['Customer Name', v(job.clientName)],
    ['Company Name', v(sheet.companyName)],
    ['Volume', v(sheet.volume)],
  ] });
  const right = drawPanel(doc, { x: 107, y: top, w: 89, heading: 'Move Details', wrap: true, rows: [
    ['Quotation No.', v(sheet.quotationNumber)],
    ['Origin with Floor', v(sheet.originFloor)],
    ['Destination with Floor', v(sheet.destinationFloor)],
    ['Lift (Available / By)', `${lift} / ${liftBy}`],
    ['Outsource Vendor Name', v(sheet.outsourceVendorName)],
    ['Allotted To', csAllotted(job.allocation)],
    ['Status', CS_STAGE[sheet.stage] || CS_STAGE.estimate],
  ] });
  let y = Math.max(left, right) + 5;

  // Cost particulars: a shaded row per section, then its lines
  const lines = new Map((sheet.lines || []).map((l) => [l.key, l]));
  const body = [];
  const sectionRow = { fillColor: CS_TINT, fontStyle: 'bold' };
  sections.forEach((s) => {
    if (s.lines.length === 1) {
      const l = lines.get(s.lines[0].key) || {};
      body.push([`(${s.key}) ${s.title}`, pdfText(l.details), '', csAmount(l.cost), csAmount(l.actualCost)].map((content) => ({ content, styles: sectionRow })));
      return;
    }
    body.push([`(${s.key}) ${s.title}`, '', s.measure || '', '', ''].map((content, i) => ({ content, styles: { ...sectionRow, ...(i === 2 ? { halign: 'center', fontSize: 7.5 } : {}) } })));
    s.lines.forEach((def, i) => {
      const l = lines.get(def.key) || {};
      body.push([`   (${def.letter || String.fromCharCode(97 + i)}) ${def.label}${def.retired ? ' (no longer used)' : ''}`, pdfText(l.details), s.measure ? pdfText(l.measure) : '', csAmount(l.cost), csAmount(l.actualCost)]);
    });
  });
  body.push(['TOTAL', '', '', csAmount(sheet.totalCost || 0), csAmount(sheet.totalActualCost || 0)]
    .map((content) => ({ content, styles: { fontStyle: 'bold', fillColor: [243, 244, 246] } })));
  autoTable(doc, {
    startY: y,
    head: [['Particulars', 'Details', '', 'Estimated Cost (Rs.)', 'Actual Cost (Rs.)']],
    body,
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid', // a wrapped line moves to the next page whole
    margin: { left: 14, right: 14, bottom: 297 - CS_BOTTOM },
    // Compact rows so a whole sheet — table, totals, Revenue, signatures —
    // fits one A4 page, as the printed form does; longer text still wraps
    styles: { font: 'helvetica', fontSize: 7, cellPadding: { top: 0.35, bottom: 0.35, left: 1.4, right: 1.4 }, textColor: INK, lineColor: [209, 213, 219], lineWidth: 0.15, valign: 'middle', overflow: 'linebreak' },
    headStyles: { fillColor: CS_ROSE, textColor: 255, fontStyle: 'bold', halign: 'center', fontSize: 7.5, cellPadding: 1.1 },
    columnStyles: {
      0: { cellWidth: 74 }, 1: { cellWidth: 40 }, 2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 24, halign: 'right' }, 4: { cellWidth: 24, halign: 'right' },
    },
    // Estimated Cost (Co-ordination) and Actual Cost (Operations) tinted
    // apart, as on screen
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index === 3) d.cell.styles.fillColor = [30, 64, 175];
      if (d.section === 'head' && d.column.index === 4) d.cell.styles.fillColor = [180, 83, 9];
    },
  });
  y = doc.lastAutoTable.finalY + 3.5;
  // Start a new page when the next block would not fit; returns where it goes
  const ensure = (h) => { if (y + h > CS_BOTTOM) { doc.addPage(); y = 20; } return y; };

  // Totals — the three figures that matter, large — with who submitted each stage
  ensure(21);
  const savings = Number(sheet.totalSavings || 0);
  [
    ['Total Estimated Cost', money(sheet.totalCost), [239, 246, 255], [30, 64, 175]],
    ['Total Actual Cost', money(sheet.totalActualCost), [255, 251, 235], [146, 64, 14]],
    ['Total Savings Amount', money(savings), savings < 0 ? [254, 242, 242] : [240, 253, 244], savings < 0 ? [185, 28, 28] : [21, 128, 61]],
  ].forEach(([label, value, fill, ink], i) => {
    const x = 14 + i * 61.33;
    doc.setFillColor(...fill);
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(x, y, 59.33, 13, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(label, x + 3, y + 4.5);
    if (i === 2) {
      doc.setFontSize(6.5);
      doc.text('(Estimated - Actual)', x + 56.33, y + 4.5, { align: 'right' });
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...ink);
    doc.text(value, x + 3, y + 10.5);
  });
  y += 17;

  // Who submitted each stage, and when
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text(`${csSubmitted('Estimated Cost', sheet.estimateSubmittedByName, sheet.estimateSubmittedAt)}   |   ${csSubmitted('Actual Cost', sheet.actualSubmittedByName, sheet.actualSubmittedAt)}`, 14, y);
  y += 3.5;

  // Revenue (wrapped at the size it is drawn at) — only for those allowed
  // to see it; the server does not send it to anyone else
  if (showRevenue) y = drawCsRevenue(doc, sheet, y, ensure);

  // Signatures
  ensure(15);
  ['Sales', 'Operations', 'Accounts', 'Director'].forEach((label, i) => {
    const x = 14 + i * 46;
    doc.setDrawColor(209, 213, 219);
    doc.roundedRect(x, y, 42, 15, 1.5, 1.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(label, x + 3, y + 4.8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.line(x + 3, y + 10.5, x + 39, y + 10.5);
    doc.text('Sign', x + 3, y + 13.6);
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const note = `OmTrax CRM · Budgeted Cost Sheet · Job ${jobNo}`;
  drawFooter(doc, doc.getTextWidth(note) <= 66 ? note : 'OmTrax CRM · Budgeted Cost Sheet');
  return doc;
};

/**
 * Download a job's Budgeted Cost Sheet as PDF, or open it to view / print.
 * @param {{ job: Object, sheet: Object, sections: Array }} data
 */
export const exportCostSheetPdf = async (data, { open = false } = {}) => {
  const libs = await loadPdf();
  const doc = buildCostSheetPdf(data, libs);
  const safe = (v) => String(v || '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  const name = `Budgeted-Cost-Sheet_${safe(data.job.jobNumber) || 'job'}.pdf`;
  if (open) {
    const url = doc.output('bloburl');
    const win = window.open(url, '_blank');
    if (!win) doc.save(name); // pop-up blocked: download instead
    return;
  }
  doc.save(name);
};
