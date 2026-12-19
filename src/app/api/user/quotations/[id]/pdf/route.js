
import PDFDocument from 'pdfkit';
import mongoose from 'mongoose';

import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';
import sharp from 'sharp';
import Quotation from '@/models/quotation.model.js';
import '@/models/index.js';

export const runtime = 'nodejs';

const AUTH_ERRORS = [
    'Not authenticated',
    'Invalid or expired session',
    'Invalid token',
    'User not found',
    'User account is inactive',
];

const money = (value, currency = 'INR') => {
    return `${currency} ${Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const dateText = (value) => {
    if (!value) return '-';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '-';

    return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });
};

const addText = (
    doc,
    value,
    options = {}
) => {
    const {
        x = 40,
        width = 515,
        size = 9,
        bold = false,
        color = '#333333',
        gap = 4,
    } = options;

    const text = String(value ?? '');

    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
    doc.fontSize(size);
    doc.fillColor(color);

    const height = doc.heightOfString(text, {
        width,
        lineGap: 1,
    });

    if (doc.y + height > doc.page.height - 45) {
        doc.addPage();
    }

    doc.text(text, x, doc.y, {
        width,
        lineGap: 1,
    });

    doc.y += height + gap;
};

const makePdfBuffer = (doc) => {
    return new Promise((resolve, reject) => {
        const chunks = [];

        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        doc.end();
    });
};

// ============================================================
// GET PDF
// ============================================================

export async function GET(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);
        const { id } = await params;

        if (!user.companyId) {
            return Response.json(
                { success: false, message: 'Company not found' },
                { status: 400 }
            );
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return Response.json(
                { success: false, message: 'Invalid quotation ID' },
                { status: 400 }
            );
        }

        const quotation = await Quotation.findOne({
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
                'items.productId',
                'name sku description image price currency unit specifications'
            )
            .lean();

        if (!quotation) {
            return Response.json(
                { success: false, message: 'Quotation not found' },
                { status: 404 }
            );
        }

        const company = quotation.companyId || {};
        const lead = quotation.leadId || {};
        const currency = quotation.currency || 'INR';

        // ========================================================
        // LOAD COMPANY LOGO FROM CLOUDFLARE R2
        // ========================================================

        let logoBuffer = null;

        if (company.logoUrl) {
            try {
                const logoUrl = new URL(company.logoUrl);

                if (logoUrl.protocol !== 'https:') {
                    throw new Error('Invalid company logo URL');
                }

                const logoResponse = await fetch(logoUrl, {
                    signal: AbortSignal.timeout(5000),
                    redirect: 'error',
                });

                if (!logoResponse.ok) {
                    throw new Error('Unable to fetch company logo');
                }

                const contentType =
                    logoResponse.headers.get('content-type') || '';

                const allowedTypes = [
                    'image/jpeg',
                    'image/png',
                    'image/webp',
                ];

                if (!allowedTypes.includes(contentType.split(';')[0].trim())) {
                    throw new Error('Unsupported company logo format');
                }

                const contentLength = Number(
                    logoResponse.headers.get('content-length') || 0
                );

                if (contentLength > 5 * 1024 * 1024) {
                    throw new Error('Company logo exceeds 5MB');
                }

                const imageBuffer = Buffer.from(
                    await logoResponse.arrayBuffer()
                );

                if (imageBuffer.length > 5 * 1024 * 1024) {
                    throw new Error('Company logo exceeds 5MB');
                }

                // Convert JPG, PNG or WEBP into PDFKit-compatible PNG.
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

            } catch (error) {
                console.error(
                    'QUOTATION PDF LOGO ERROR:',
                    error.message
                );

                logoBuffer = null;
            }
        }

        // ========================================================
        // CREATE PDF
        // ========================================================

        const doc = new PDFDocument({
            size: 'A4',
            margins: {
                top: 35,
                bottom: 40,
                left: 40,
                right: 40,
            },
            bufferPages: false,
            info: {
                Title: `Proposal ${quotation.quotationNumber}`,
                Author: company.name || 'Company',
                Subject: 'Quotation Proposal',
            },
        });

        const pageWidth = doc.page.width;
        const contentWidth = pageWidth - 80;

        // ========================================================
        // HEADER: LOGO LEFT, COMPANY DETAILS RIGHT
        // ========================================================

        const drawHeader = () => {
            const top = 32;

            if (logoBuffer) {
                try {
                    doc.image(logoBuffer, 40, top, {
                        fit: [175, 75],
                        align: 'left',
                        valign: 'center',
                    });
                } catch (error) {
                    console.error('PDF IMAGE ERROR:', error.message);
                }
            }

            const companyLines = [
                company.name,
                company.address
                    ? `${company.address}${company.state ? `, ${company.state}` : ''}${company.country ? `, ${company.country}` : ''}`
                    : '',
                company.phone ? `Call us: ${company.phone}` : '',
                company.email ? `Email: ${company.email}` : '',
                company.website ? `Website: ${company.website}` : '',
            ].filter(Boolean);

            doc.font('Helvetica-Bold')
                .fontSize(15)
                .fillColor('#282828')
                .text(company.name || 'Company Name', 265, top, {
                    width: 290,
                    align: 'right',
                });

            doc.font('Helvetica')
                .fontSize(8.5)
                .fillColor('#444444')
                .text(
                    companyLines.slice(1).join('\n'),
                    265,
                    top + 22,
                    {
                        width: 290,
                        align: 'right',
                        lineGap: 2,
                    }
                );

            doc.moveTo(40, 122)
                .lineTo(pageWidth - 40, 122)
                .lineWidth(0.8)
                .strokeColor('#c9c9c9')
                .stroke();

            doc.y = 135;
        };

        doc.on('pageAdded', drawHeader);
        drawHeader();

        // ========================================================
        // PROPOSAL TITLE
        // ========================================================

        doc.font('Helvetica-Bold')
            .fontSize(18)
            .fillColor('#242424')
            .text('PROPOSAL', 40, doc.y, {
                width: contentWidth,
                align: 'center',
            });

        doc.y += 34;

        // ========================================================
        // CUSTOMER INFORMATION
        // ========================================================

        const customerLines = [
            { label: 'To', value: '' },
            { label: 'Client Name', value: lead.name },
            { label: 'Company name', value: lead.companyName },
            { label: 'Address', value: lead.place },
            { label: 'GST No.', value: lead.gstNumber },
            { label: 'Date', value: dateText(quotation.quotationDate) },
            { label: 'Proposal No.', value: quotation.quotationNumber },
        ];

        const customerText = customerLines
            .map((line) => {
                if (line.label === 'To') return 'To,';

                return `${line.label}: ${line.value || '-'}`;
            })
            .join('\n');

        doc.font('Helvetica')
            .fontSize(9);

        const customerHeight = doc.heightOfString(customerText, {
            width: contentWidth - 28,
            lineGap: 3,
        }) + 20;

        if (doc.y + customerHeight > doc.page.height - 45) {
            doc.addPage();
        }

        const customerY = doc.y;

        doc.roundedRect(
            40,
            customerY,
            contentWidth,
            customerHeight,
            5
        )
            .fill('#f3f5f5');

        doc.rect(40, customerY, 4, customerHeight)
            .fill('#819da2');

        doc.font('Helvetica')
            .fontSize(9)
            .fillColor('#222222')
            .text(
                customerText,
                53,
                customerY + 10,
                {
                    width: contentWidth - 26,
                    lineGap: 3,
                }
            );

        doc.y = customerY + customerHeight + 15;

        // ========================================================
        // PRODUCT TABLE
        // ========================================================

        const tableX = 40;
        const colNo = 28;
        const colDescription = 300;
        const colQuantity = 72;
        const colAmount = contentWidth - colNo - colDescription - colQuantity;

        const xNo = tableX;
        const xDescription = xNo + colNo;
        const xQuantity = xDescription + colDescription;
        const xAmount = xQuantity + colQuantity;

        const drawTableHeader = () => {
            const y = doc.y;

            doc.rect(tableX, y, contentWidth, 26)
                .fill('#eaeaea');

            doc.font('Helvetica-Bold')
                .fontSize(8)
                .fillColor('#222222');

            doc.text('S.No.', xNo + 3, y + 9, {
                width: colNo - 5,
            });

            doc.text('Description', xDescription + 3, y + 9, {
                width: colDescription - 6,
            });

            doc.text('Qty.', xQuantity, y + 9, {
                width: colQuantity - 5,
                align: 'right',
            });

            doc.text(`Amount (${currency})`, xAmount, y + 9, {
                width: colAmount,
                align: 'right',
            });

            doc.y = y + 26;
        };

        drawTableHeader();

        for (let index = 0; index < (quotation.items || []).length; index++) {
            const item = quotation.items[index];
            const product = item.productId || {};

            const description = [
                product.name || 'Product unavailable',
                product.sku ? `SKU: ${product.sku}` : '',
                product.description || '',
                ...(product.specifications || []).map(
                    (spec) => `${spec.label}: ${spec.value}`
                ),
            ]
                .filter(Boolean)
                .join('\n');

            doc.font('Helvetica')
                .fontSize(8.5);

            const descriptionHeight = doc.heightOfString(description, {
                width: colDescription - 12,
                lineGap: 2,
            });

            const rowHeight = Math.max(28, descriptionHeight + 14);

            if (doc.y + rowHeight > doc.page.height - 65) {
                doc.addPage();
                drawTableHeader();
            }

            const y = doc.y;

            doc.moveTo(tableX, y + rowHeight)
                .lineTo(tableX + contentWidth, y + rowHeight)
                .lineWidth(0.5)
                .strokeColor('#dddddd')
                .stroke();

            doc.font('Helvetica-Bold')
                .fontSize(8.5)
                .fillColor('#222222')
                .text(`${index + 1}.`, xNo + 3, y + 8, {
                    width: colNo - 5,
                });

            doc.font('Helvetica')
                .fontSize(8.5)
                .fillColor('#333333')
                .text(description, xDescription + 3, y + 7, {
                    width: colDescription - 12,
                    lineGap: 2,
                });

            doc.text(
                `${Number(item.quantity || 0).toLocaleString('en-IN')}${product.unit ? ` ${product.unit}` : ''}`,
                xQuantity,
                y + 8,
                {
                    width: colQuantity - 5,
                    align: 'right',
                }
            );

            doc.font('Helvetica-Bold')
                .text(
                    money(item.total, currency),
                    xAmount,
                    y + 8,
                    {
                        width: colAmount,
                        align: 'right',
                    }
                );

            doc.y = y + rowHeight;
        }

        doc.y += 12;

        // ========================================================
        // TOTALS
        // ========================================================

        const subtotal = Number(quotation.subtotal || 0);
        const discountAmount = Number(quotation.discountAmount || 0);
        const gstAmount = Number(quotation.gstAmount || 0);
        const totalAmount = Number(quotation.totalAmount || 0);

        const totalsX = 290;
        const totalsWidth = contentWidth - (totalsX - tableX);

        const discountLabel =
            quotation.discountType === 'percentage'
                ? `Total Discount (${quotation.discountValue || 0}%)`
                : 'Total Discount';

        const totalRows = [
            ['Subtotal', money(subtotal, currency)],
            [discountLabel, money(discountAmount, currency)],
            [`GST @ ${quotation.gstPercentage || 0}%`, money(gstAmount, currency)],
        ];

        const drawTotalRow = (label, value, bold = false) => {
            if (doc.y > doc.page.height - 75) {
                doc.addPage();
            }

            const y = doc.y;

            doc.moveTo(totalsX, y)
                .lineTo(totalsX + totalsWidth, y)
                .strokeColor('#d5d5d5')
                .stroke();

            doc.font(bold ? 'Helvetica-Bold' : 'Helvetica')
                .fontSize(bold ? 10 : 8.5)
                .fillColor('#222222');

            doc.text(label, totalsX + 3, y + 7, {
                width: totalsWidth * 0.62,
            });

            doc.text(value, totalsX, y + 7, {
                width: totalsWidth - 4,
                align: 'right',
            });

            doc.y = y + (bold ? 30 : 23);
        };

        totalRows.forEach(([label, value]) => {
            drawTotalRow(label, value);
        });

        drawTotalRow(
            'Total Payable Amount',
            money(totalAmount, currency),
            true
        );

        // ========================================================
        // AMOUNT IN WORDS
        // ========================================================

        addText(
            doc,
            `Amount Payable: ${money(totalAmount, currency)}`,
            {
                size: 9,
                bold: true,
                gap: 5,
            }
        );

        // ========================================================
        // ADDITIONAL TERMS
        // ========================================================

        if (quotation.paymentTerms) {
            addText(doc, 'Payment Terms', {
                size: 10,
                bold: true,
                gap: 3,
            });

            addText(doc, quotation.paymentTerms, {
                size: 8.5,
                gap: 8,
            });
        }

        if (quotation.deliveryTerms) {
            addText(doc, 'Delivery Terms', {
                size: 10,
                bold: true,
                gap: 3,
            });

            addText(doc, quotation.deliveryTerms, {
                size: 8.5,
                gap: 8,
            });
        }

        if (quotation.notes) {
            addText(doc, 'Notes', {
                size: 10,
                bold: true,
                gap: 3,
            });

            addText(doc, quotation.notes, {
                size: 8.5,
                gap: 8,
            });
        }

        if (quotation.termsAndConditions) {
            if (doc.y + 35 > doc.page.height - 50) {
                doc.addPage();
            }

            doc.rect(40, doc.y, contentWidth, 23)
                .fill('#e5e5e5');

            doc.font('Helvetica-Bold')
                .fontSize(11)
                .fillColor('#222222')
                .text('Terms & Conditions', 48, doc.y + 6);

            doc.y += 33;

            addText(doc, quotation.termsAndConditions, {
                size: 8,
                gap: 8,
            });
        }

        // ========================================================
        // FOOTER
        // ========================================================

        if (doc.y + 55 > doc.page.height - 40) {
            doc.addPage();
        }

        const footerY = Math.min(
            Math.max(doc.y + 18, doc.page.height - 75),
            doc.page.height - 65
        );

        doc.moveTo(40, footerY)
            .lineTo(pageWidth - 40, footerY)
            .strokeColor('#d5d5d5')
            .stroke();

        doc.font('Helvetica')
            .fontSize(8)
            .fillColor('#555555');

        doc.text(company.email || '', 40, footerY + 10, {
            width: 220,
        });

        doc.text(company.phone || '', 300, footerY + 10, {
            width: 255,
            align: 'right',
        });

        // ========================================================
        // RETURN PDF
        // ========================================================

        const pdfBuffer = await makePdfBuffer(doc);

        const safeNumber = String(
            quotation.quotationNumber || 'quotation'
        ).replace(/[^a-zA-Z0-9-_]/g, '_');

        return new Response(pdfBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `inline; filename="${safeNumber}.pdf"`,
                'Content-Length': String(pdfBuffer.length),
                'Cache-Control': 'private, no-store, max-age=0',
            },
        });
    } catch (error) {
        console.error('QUOTATION PDF ERROR:', error);

        const isAuthError = AUTH_ERRORS.includes(error.message);

        return Response.json(
            {
                success: false,
                message: isAuthError
                    ? error.message
                    : 'Failed to generate quotation PDF',
            },
            { status: isAuthError ? 401 : 500 }
        );
    }
}
