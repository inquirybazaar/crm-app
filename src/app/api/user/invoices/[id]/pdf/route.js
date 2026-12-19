
import PDFDocument from 'pdfkit';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';

import Invoice from '@/models/invoice.model.js';
import '@/models/index.js';

export const runtime = 'nodejs';

// ============================================================
// CONFIGURATION
// ============================================================

const LEFT = 40;
const RIGHT = 40;
const PAGE_TOP = 135;
const PAGE_BOTTOM = 95;

const AUTH_ERRORS = [
    'Not authenticated',
    'Invalid or expired session',
    'Invalid token',
    'User not found',
    'User account is inactive',
];

// ============================================================
// FORMAT CURRENCY
// ============================================================

const formatMoney = (amount, currency = 'INR') => {
    try {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(Number(amount || 0));
    } catch {
        return `${currency} ${Number(amount || 0).toFixed(2)}`;
    }
};

// ============================================================
// FORMAT DATE
// ============================================================

const formatDate = (value) => {
    if (!value) return '-';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '-';

    return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });
};

// ============================================================
// NUMBER TO WORDS - INDIAN FORMAT
// ============================================================

const numberToWords = (number) => {
    const ones = [
        '',
        'One',
        'Two',
        'Three',
        'Four',
        'Five',
        'Six',
        'Seven',
        'Eight',
        'Nine',
        'Ten',
        'Eleven',
        'Twelve',
        'Thirteen',
        'Fourteen',
        'Fifteen',
        'Sixteen',
        'Seventeen',
        'Eighteen',
        'Nineteen',
    ];

    const tens = [
        '',
        '',
        'Twenty',
        'Thirty',
        'Forty',
        'Fifty',
        'Sixty',
        'Seventy',
        'Eighty',
        'Ninety',
    ];

    const belowHundred = (n) => {
        if (n < 20) return ones[n];

        return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''
            }`;
    };

    const belowThousand = (n) => {
        if (n < 100) return belowHundred(n);

        return `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${belowHundred(n % 100)}` : ''
            }`;
    };

    if (!Number.isFinite(number) || number < 0) {
        return 'Zero';
    }

    let n = Math.floor(number);

    if (n === 0) return 'Zero';

    const groups = [
        { value: 10000000, label: 'Crore' },
        { value: 100000, label: 'Lakh' },
        { value: 1000, label: 'Thousand' },
        { value: 100, label: 'Hundred' },
    ];

    const parts = [];

    groups.forEach(({ value, label }) => {
        if (n >= value) {
            const amount = Math.floor(n / value);

            parts.push(
                `${belowThousand(amount)} ${label}`
            );

            n %= value;
        }
    });

    if (n > 0) {
        parts.push(belowHundred(n));
    }

    return parts.join(' ');
};

const amountInWords = (amount, currency = 'INR') => {
    const rounded = Math.round(
        (Number(amount || 0) + Number.EPSILON) * 100
    );

    const rupees = Math.floor(rounded / 100);
    const paise = rounded % 100;

    if (currency !== 'INR') {
        return formatMoney(amount, currency);
    }

    let result = `${numberToWords(rupees)} Rupees`;

    if (paise > 0) {
        result += ` and ${numberToWords(paise)} Paise`;
    }

    return `${result} Only`;
};

// ============================================================
// PDF BUFFER
// ============================================================

const makePdfBuffer = (doc) => {
    return new Promise((resolve, reject) => {
        const chunks = [];

        doc.on('data', (chunk) => chunks.push(chunk));

        doc.on('end', () => {
            resolve(Buffer.concat(chunks));
        });

        doc.on('error', reject);

        doc.end();
    });
};

// ============================================================
// WORD WRAPPING
// ============================================================

const wrapText = (doc, value, width) => {
    const text = String(value ?? '');

    const paragraphs = text.split(/\r?\n/);
    const lines = [];

    paragraphs.forEach((paragraph) => {
        const words = paragraph.trim().split(/\s+/).filter(Boolean);

        if (!words.length) {
            lines.push('');
            return;
        }

        let currentLine = '';

        words.forEach((word) => {
            let remainingWord = word;

            // Break unusually long words without overflowing.
            while (remainingWord) {
                const candidate = currentLine
                    ? `${currentLine} ${remainingWord}`
                    : remainingWord;

                if (doc.widthOfString(candidate) <= width) {
                    currentLine = candidate;
                    remainingWord = '';
                    continue;
                }

                if (currentLine) {
                    lines.push(currentLine);
                    currentLine = '';
                    continue;
                }

                let piece = '';

                for (const character of remainingWord) {
                    const candidatePiece = piece + character;

                    if (
                        doc.widthOfString(candidatePiece) > width &&
                        piece
                    ) {
                        break;
                    }

                    piece = candidatePiece;
                }

                if (!piece) {
                    piece = remainingWord[0];
                }

                lines.push(piece);
                remainingWord = remainingWord.slice(piece.length);
            }
        });

        if (currentLine) {
            lines.push(currentLine);
        }
    });

    return lines;
};

// ============================================================
// GET INVOICE PDF
// ============================================================

export async function GET(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);
        const { id } = await params;

        // ========================================================
        // AUTHENTICATION
        // ========================================================

        if (!user.companyId) {
            return Response.json(
                {
                    success: false,
                    message: 'Company not found',
                },
                { status: 400 }
            );
        }

        // TODO: Enable after adding invoices.access permission.
        // if (!hasPermission(user.roleId, 'invoices', 'access')) {
        //     return Response.json(
        //         {
        //             success: false,
        //             message: 'Permission denied',
        //         },
        //         { status: 403 }
        //     );
        // }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return Response.json(
                {
                    success: false,
                    message: 'Invalid invoice ID',
                },
                { status: 400 }
            );
        }

        // ========================================================
        // FETCH INVOICE
        // ========================================================

        const invoice = await Invoice.findOne({
            _id: id,
            companyId: user.companyId,
        })
            .populate(
                'companyId',
                'name email phone website logoUrl address state country gst'
            )
            .populate(
                'leadId',
                'name companyName email phone place gstNumber'
            )
            .populate(
                'quotationId',
                'quotationNumber'
            )
            .populate(
                'items.productId',
                'name sku description image price currency unit specifications'
            )
            .lean();

        if (!invoice) {
            return Response.json(
                {
                    success: false,
                    message: 'Invoice not found',
                },
                { status: 404 }
            );
        }

        const company = invoice.companyId || {};
        const lead = invoice.leadId || {};

        const currency = invoice.currency || 'INR';

        const subtotal = Number(invoice.subtotal || 0);
        const discountAmount = Number(invoice.discountAmount || 0);
        const gstAmount = Number(invoice.gstAmount || 0);

        const totalAmount = Number(invoice.totalAmount || 0);
        const paidAmount = Number(invoice.paidAmount || 0);

        const balanceDue = Math.max(
            0,
            totalAmount - paidAmount
        );

        // ========================================================
        // LOAD COMPANY LOGO
        // ========================================================
        let logoBuffer = null;

        if (company.logoUrl) {
            try {
                const logoUrl = new URL(company.logoUrl);

                if (logoUrl.protocol === 'https:') {
                    const response = await fetch(logoUrl, {
                        signal: AbortSignal.timeout(5000),
                        redirect: 'error',
                    });

                    const contentType =
                        response.headers.get('content-type') || '';

                    const validImage =
                        contentType.includes('image/png') ||
                        contentType.includes('image/jpeg') ||
                        contentType.includes('image/webp');

                    const contentLength = Number(
                        response.headers.get('content-length') || 0
                    );

                    if (
                        response.ok &&
                        validImage &&
                        (!contentLength || contentLength <= 5 * 1024 * 1024)
                    ) {
                        const imageBuffer = Buffer.from(
                            await response.arrayBuffer()
                        );

                        if (imageBuffer.length <= 5 * 1024 * 1024) {
                            // Convert image to PNG for PDFKit compatibility.
                            logoBuffer = await sharp(imageBuffer)
                                .rotate()
                                .resize({
                                    width: 1000,
                                    height: 500,
                                    fit: 'inside',
                                    withoutEnlargement: true,
                                })
                                .png()
                                .toBuffer();
                        }
                    }
                }
            } catch (error) {
                console.error(
                    'INVOICE PDF LOGO ERROR:',
                    error.message
                );
            }
        }

        // ========================================================
        // INITIALIZE PDF
        // ========================================================

        const doc = new PDFDocument({
            size: 'A4',
            margins: {
                top: PAGE_TOP,
                bottom: PAGE_BOTTOM,
                left: LEFT,
                right: RIGHT,
            },
            bufferPages: true,
            info: {
                Title: `Invoice ${invoice.invoiceNumber}`,
                Author: company.name || 'Company',
                Subject: 'Customer Invoice',
            },
        });

        const pageWidth = doc.page.width;
        const contentWidth = pageWidth - LEFT - RIGHT;
        const bodyBottom = doc.page.height - PAGE_BOTTOM;

        // ========================================================
        // DRAW TEXT WITHOUT AUTOMATIC WRAPPING
        // ========================================================

        const drawLine = (
            text,
            x,
            y,
            width,
            options = {}
        ) => {
            const {
                size = 8.5,
                bold = false,
                color = '#333333',
                align = 'left',
            } = options;

            doc.font(bold ? 'Helvetica-Bold' : 'Helvetica')
                .fontSize(size)
                .fillColor(color);

            doc.text(
                String(text ?? ''),
                x,
                y,
                {
                    width,
                    align,
                    lineBreak: false,
                    ellipsis: true,
                }
            );
        };

        // ========================================================
        // DRAW HEADER
        // ========================================================

        const drawHeader = () => {
            const top = 32;

            // LEFT: LOGO
            if (logoBuffer) {
                try {
                    doc.image(logoBuffer, LEFT, top, {
                        fit: [175, 75],
                        align: 'left',
                        valign: 'center',
                    });
                } catch (error) {
                    console.error(
                        'INVOICE PDF IMAGE ERROR:',
                        error.message
                    );
                }
            }

            // RIGHT: COMPANY NAME
            drawLine(
                company.name || 'Company Name',
                265,
                top,
                290,
                {
                    size: 15,
                    bold: true,
                    color: '#282828',
                    align: 'right',
                }
            );

            const details = [
                company.address
                    ? `${company.address}${company.state ? `, ${company.state}` : ''}${company.country ? `, ${company.country}` : ''}`
                    : '',
                company.phone ? `Call us: ${company.phone}` : '',
                company.email ? `Email: ${company.email}` : '',
                company.website ? `Website: ${company.website}` : '',
                company.gst ? `GSTIN: ${company.gst}` : '',
            ].filter(Boolean);

            let detailY = top + 23;

            details.slice(0, 5).forEach((line) => {
                drawLine(
                    line,
                    265,
                    detailY,
                    290,
                    {
                        size: 8,
                        color: '#444444',
                        align: 'right',
                    }
                );

                detailY += 11;
            });

            // HEADER DIVIDER
            doc.moveTo(LEFT, 122)
                .lineTo(pageWidth - RIGHT, 122)
                .lineWidth(0.8)
                .strokeColor('#c9c9c9')
                .stroke();

            doc.y = PAGE_TOP;
        };

        // ========================================================
        // MANUAL PAGE MANAGEMENT
        // ========================================================

        const startNewPage = () => {
            doc.addPage();
            drawHeader();
        };

        const ensureSpace = (height) => {
            if (doc.y + height <= bodyBottom) {
                return false;
            }

            startNewPage();

            return true;
        };

        // First page header.
        drawHeader();

        // ========================================================
        // DRAW WRAPPED PARAGRAPH
        // ========================================================

        const addParagraph = (
            value,
            options = {}
        ) => {
            if (!value) return;

            const {
                x = LEFT,
                width = contentWidth,
                size = 8.5,
                bold = false,
                color = '#444444',
                gap = 7,
                lineHeight = 11,
            } = options;

            doc.font(bold ? 'Helvetica-Bold' : 'Helvetica')
                .fontSize(size);

            const lines = wrapText(doc, value, width);

            lines.forEach((line) => {
                ensureSpace(lineHeight + 1);

                drawLine(
                    line,
                    x,
                    doc.y,
                    width,
                    {
                        size,
                        bold,
                        color,
                    }
                );

                doc.y += lineHeight;
            });

            doc.y += gap;
        };

        // ========================================================
        // INVOICE TITLE
        // ========================================================

        ensureSpace(30);

        drawLine(
            'TAX INVOICE',
            LEFT,
            doc.y,
            contentWidth,
            {
                size: 19,
                bold: true,
                color: '#242424',
                align: 'center',
            }
        );

        doc.y += 34;

        // ========================================================
        // CUSTOMER DETAILS
        // ========================================================

        const customerLines = [
            'Bill To,',
            `Client Name: ${lead.name || '-'}`,
            `Company Name: ${lead.companyName || '-'}`,
            `Address: ${lead.place || '-'}`,
            `GST No.: ${lead.gstNumber || '-'}`,
            `Invoice Date: ${formatDate(invoice.invoiceDate)}`,
            `Due Date: ${formatDate(invoice.dueDate)}`,
            `Invoice No.: ${invoice.invoiceNumber || '-'}`,
        ];

        if (invoice.quotationId?.quotationNumber) {
            customerLines.push(
                `Proposal No.: ${invoice.quotationId.quotationNumber}`
            );
        }

        const customerWidth = contentWidth - 26;
        const customerLineHeight = 12;

        doc.font('Helvetica').fontSize(9);

        const customerWrappedLines = customerLines.flatMap((line) =>
            wrapText(doc, line, customerWidth)
        );

        const customerHeight =
            20 + customerWrappedLines.length * customerLineHeight;

        ensureSpace(customerHeight + 15);

        const customerY = doc.y;

        doc.roundedRect(
            LEFT,
            customerY,
            contentWidth,
            customerHeight,
            5
        ).fill('#f3f5f5');

        doc.rect(
            LEFT,
            customerY,
            4,
            customerHeight
        ).fill('#819da2');

        let customerTextY = customerY + 10;

        customerWrappedLines.forEach((line, index) => {
            drawLine(
                line,
                LEFT + 13,
                customerTextY,
                customerWidth,
                {
                    size: 9,
                    bold: index === 0,
                    color: '#222222',
                }
            );

            customerTextY += customerLineHeight;
        });

        doc.y = customerY + customerHeight + 15;

        // ========================================================
        // TABLE CONFIGURATION
        // ========================================================

        const tableX = LEFT;

        const colNo = 28;
        const colDescription = 250;
        const colPrice = 78;
        const colQuantity = 55;

        const colAmount =
            contentWidth -
            colNo -
            colDescription -
            colPrice -
            colQuantity;

        const xNo = tableX;
        const xDescription = xNo + colNo;
        const xPrice = xDescription + colDescription;
        const xQuantity = xPrice + colPrice;
        const xAmount = xQuantity + colQuantity;

        // ========================================================
        // TABLE HEADER
        // ========================================================

        const drawTableHeader = () => {
            const y = doc.y;

            doc.rect(
                tableX,
                y,
                contentWidth,
                27
            ).fill('#eaeaea');

            drawLine('S.No.', xNo + 3, y + 9, colNo - 5, {
                size: 7.5,
                bold: true,
                color: '#222222',
            });

            drawLine(
                'Description',
                xDescription + 3,
                y + 9,
                colDescription - 6,
                {
                    size: 7.5,
                    bold: true,
                    color: '#222222',
                }
            );

            drawLine('Price', xPrice, y + 9, colPrice - 4, {
                size: 7.5,
                bold: true,
                color: '#222222',
                align: 'right',
            });

            drawLine('Qty.', xQuantity, y + 9, colQuantity - 4, {
                size: 7.5,
                bold: true,
                color: '#222222',
                align: 'right',
            });

            drawLine('Amount', xAmount, y + 9, colAmount, {
                size: 7.5,
                bold: true,
                color: '#222222',
                align: 'right',
            });

            doc.y = y + 27;
        };

        ensureSpace(28);
        drawTableHeader();

        // ========================================================
        // PRODUCT ROWS
        // ========================================================

        const rowLineHeight = 11;
        const rowPadding = 14;

        for (
            let index = 0;
            index < (invoice.items || []).length;
            index++
        ) {
            const item = invoice.items[index];
            const product = item.productId || {};

            const quantity = Number(item.quantity || 0);
            const lineTotal = Number(item.total || 0);

            const unitPrice =
                quantity > 0 ? lineTotal / quantity : 0;

            const descriptionParts = [
                product.name || 'Product unavailable',
                product.sku ? `SKU: ${product.sku}` : '',
                product.description || '',
                ...(product.specifications || []).map(
                    (spec) => `${spec.label}: ${spec.value}`
                ),
            ].filter(Boolean);

            doc.font('Helvetica').fontSize(8);

            const descriptionLines = [];

            descriptionParts.forEach((part, partIndex) => {
                if (partIndex > 0 && product.name) {
                    // Keep individual description/spec lines visually separated.
                    descriptionLines.push('');
                }

                descriptionLines.push(
                    ...wrapText(doc, part, colDescription - 12)
                );
            });

            if (descriptionLines.length === 0) {
                descriptionLines.push('Product');
            }

            // Split long product descriptions safely across pages.
            let offset = 0;
            let firstSegment = true;

            while (offset < descriptionLines.length) {
                const available =
                    bodyBottom - doc.y - rowPadding;

                if (available < 30) {
                    startNewPage();
                    drawTableHeader();
                    continue;
                }

                const capacity = Math.max(
                    1,
                    Math.floor(
                        (available - rowPadding) / rowLineHeight
                    )
                );

                const segmentLines = descriptionLines.slice(
                    offset,
                    offset + capacity
                );

                const rowHeight = Math.max(
                    30,
                    segmentLines.length * rowLineHeight + rowPadding
                );

                const y = doc.y;

                // Bottom border for the current row segment.
                doc.moveTo(tableX, y + rowHeight)
                    .lineTo(tableX + contentWidth, y + rowHeight)
                    .lineWidth(0.5)
                    .strokeColor('#dddddd')
                    .stroke();

                // Only draw numeric data on the first segment.
                if (firstSegment) {
                    drawLine(
                        `${index + 1}.`,
                        xNo + 3,
                        y + 8,
                        colNo - 5,
                        {
                            size: 8,
                            bold: true,
                            color: '#222222',
                        }
                    );

                    drawLine(
                        formatMoney(unitPrice, currency),
                        xPrice,
                        y + 8,
                        colPrice - 4,
                        {
                            size: 7.5,
                            color: '#333333',
                            align: 'right',
                        }
                    );

                    drawLine(
                        `${quantity.toLocaleString('en-IN')}${product.unit ? ` ${product.unit}` : ''}`,
                        xQuantity,
                        y + 8,
                        colQuantity - 4,
                        {
                            size: 7.5,
                            color: '#333333',
                            align: 'right',
                        }
                    );

                    drawLine(
                        formatMoney(lineTotal, currency),
                        xAmount,
                        y + 8,
                        colAmount,
                        {
                            size: 7.5,
                            bold: true,
                            color: '#222222',
                            align: 'right',
                        }
                    );
                } else {
                    drawLine(
                        '(continued)',
                        xNo + 3,
                        y + 8,
                        colNo - 5,
                        {
                            size: 7,
                            color: '#888888',
                        }
                    );
                }

                // Draw description lines without automatic page wrapping.
                segmentLines.forEach((line, lineIndex) => {
                    drawLine(
                        line,
                        xDescription + 3,
                        y + 7 + lineIndex * rowLineHeight,
                        colDescription - 12,
                        {
                            size: 8,
                            bold: firstSegment && lineIndex === 0,
                            color: '#333333',
                        }
                    );
                });

                doc.y = y + rowHeight;

                offset += segmentLines.length;
                firstSegment = false;

                // Start new page only when more description remains.
                if (offset < descriptionLines.length) {
                    startNewPage();
                    drawTableHeader();
                }
            }
        }

        doc.y += 12;

        // ========================================================
        // TOTAL ROWS
        // ========================================================

        const totalsX = 290;
        const totalsWidth = contentWidth - (totalsX - tableX);

        const drawTotalRow = (
            label,
            value,
            bold = false
        ) => {
            ensureSpace(30);

            const y = doc.y;

            doc.moveTo(totalsX, y)
                .lineTo(totalsX + totalsWidth, y)
                .lineWidth(0.5)
                .strokeColor('#d5d5d5')
                .stroke();

            drawLine(
                label,
                totalsX + 3,
                y + 7,
                totalsWidth * 0.62,
                {
                    size: bold ? 10 : 8.5,
                    bold,
                    color: '#222222',
                }
            );

            drawLine(
                value,
                totalsX,
                y + 7,
                totalsWidth - 4,
                {
                    size: bold ? 10 : 8.5,
                    bold,
                    color: '#222222',
                    align: 'right',
                }
            );

            doc.y = y + (bold ? 30 : 23);
        };

        drawTotalRow(
            'Subtotal',
            formatMoney(subtotal, currency)
        );

        const discountLabel =
            invoice.discountType === 'percentage'
                ? `Discount (${invoice.discountValue || 0}%)`
                : 'Discount';

        drawTotalRow(
            discountLabel,
            formatMoney(discountAmount, currency)
        );

        drawTotalRow(
            `GST @ ${invoice.gstPercentage || 0}%`,
            formatMoney(gstAmount, currency)
        );

        drawTotalRow(
            'Grand Total',
            formatMoney(totalAmount, currency),
            true
        );

        // ========================================================
        // AMOUNT IN WORDS
        // ========================================================

        addParagraph(
            `Amount in Words: ${amountInWords(totalAmount, currency)}`,
            {
                size: 8.5,
                bold: true,
                gap: 10,
                lineHeight: 12,
            }
        );

        // ========================================================
        // PAYMENT SUMMARY
        // ========================================================

        drawTotalRow(
            'Amount Paid',
            formatMoney(paidAmount, currency)
        );

        drawTotalRow(
            'Balance Due',
            formatMoney(balanceDue, currency),
            true
        );

        addParagraph(
            `Payment Status: ${(invoice.paymentStatus || 'unpaid')
                .replaceAll('_', ' ')
                .toUpperCase()}`,
            {
                size: 9,
                bold: true,
                gap: 10,
            }
        );

        // ========================================================
        // ADDITIONAL SECTIONS
        // ========================================================

        const addSection = (title, value) => {
            if (!value) return;

            ensureSpace(25);

            addParagraph(title, {
                size: 10,
                bold: true,
                color: '#222222',
                gap: 3,
                lineHeight: 13,
            });

            addParagraph(value, {
                size: 8.5,
                color: '#444444',
                gap: 9,
                lineHeight: 11,
            });
        };

        addSection('Payment Terms', invoice.paymentTerms);
        addSection('Notes', invoice.notes);

        // ========================================================
        // TERMS AND CONDITIONS
        // ========================================================

        if (invoice.termsAndConditions) {
            ensureSpace(30);

            doc.rect(
                LEFT,
                doc.y,
                contentWidth,
                23
            ).fill('#e5e5e5');

            drawLine(
                'Terms & Conditions',
                LEFT + 8,
                doc.y + 6,
                contentWidth - 16,
                {
                    size: 10,
                    bold: true,
                    color: '#222222',
                }
            );

            doc.y += 33;

            addParagraph(
                invoice.termsAndConditions,
                {
                    size: 8,
                    color: '#444444',
                    gap: 10,
                    lineHeight: 10.5,
                }
            );
        }

        // ============================================================
        // FOOTER ON ALL PAGES
        // ============================================================
        const pageRange = doc.bufferedPageRange();
        const totalPages = pageRange.count;
        for (
            let pageIndex = pageRange.start;
            pageIndex < pageRange.start + totalPages;
            pageIndex++
        ) {
            doc.switchToPage(pageIndex);

            // Footer is intentionally below the normal content area.
            // Disable automatic page creation while drawing it.
            const originalBottomMargin = doc.page.margins.bottom;
            doc.page.margins.bottom = 0;

            try {
                const footerLineY = doc.page.height - 78;
                const footerTextY = doc.page.height - 69;
                const pageNumberY = doc.page.height - 54;

                doc.save();

                doc.moveTo(LEFT, footerLineY)
                    .lineTo(pageWidth - RIGHT, footerLineY)
                    .lineWidth(0.5)
                    .strokeColor('#d5d5d5')
                    .stroke();

                drawLine(
                    company.email || '',
                    LEFT,
                    footerTextY,
                    230,
                    {
                        size: 7.5,
                        color: '#666666',
                    }
                );

                drawLine(
                    company.phone || '',
                    300,
                    footerTextY,
                    255,
                    {
                        size: 7.5,
                        color: '#666666',
                        align: 'right',
                    }
                );

                drawLine(
                    `Page ${pageIndex + 1} of ${totalPages}`,
                    LEFT,
                    pageNumberY,
                    contentWidth,
                    {
                        size: 7,
                        color: '#888888',
                        align: 'center',
                    }
                );

                doc.restore();
            } finally {
                doc.page.margins.bottom = originalBottomMargin;
            }
        }

        // ========================================================
        // GENERATE PDF
        // ========================================================

        const pdfBuffer = await makePdfBuffer(doc);

        const safeNumber = String(
            invoice.invoiceNumber || 'invoice'
        ).replace(/[^a-zA-Z0-9-_]/g, '_');

        return new Response(pdfBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `inline; filename="${safeNumber}.pdf"`,
                'Content-Length': String(pdfBuffer.length),
                'Cache-Control': 'private, no-store, max-age=0',
                'X-Content-Type-Options': 'nosniff',
            },
        });

    } catch (error) {
        console.error('INVOICE PDF ERROR:', error);

        const isAuthError = AUTH_ERRORS.includes(error.message);

        return Response.json(
            {
                success: false,
                message: isAuthError
                    ? error.message
                    : 'Failed to generate invoice PDF',
            },
            {
                status: isAuthError ? 401 : 500,
            }
        );
    }
}
