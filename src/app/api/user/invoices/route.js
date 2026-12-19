
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';
import Invoice from '@/models/invoice.model.js';
import Quotation from '@/models/quotation.model.js';
import Product from '@/models/product.model.js';
import Lead from '@/models/leads.model.js';
import '@/models/index.js';
import { getPermissionScope, hasPermission } from '@/utils/permissions';

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const AUTH_ERRORS = [
    'Not authenticated',
    'Invalid or expired session',
    'Invalid token',
    'User not found',
    'User account is inactive',
];

// ============================================================
// GET: FETCH COMPANY INVOICES
// ============================================================

export async function GET(request) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user.companyId) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 400 }
            );
        }

        const canAccess = hasPermission(user.roleId, 'invoices', 'access');

        if (!canAccess) {
            return NextResponse.json(
                { success: false, message: 'Permission denied' },
                { status: 403 }
            );
        }

        const scope = getPermissionScope(user.roleId, 'invoices');

        const { searchParams } = new URL(request.url);

        const page = Math.max(
            1,
            Number.parseInt(searchParams.get('page') || '1', 10) || 1
        );

        const limit = Math.min(
            100,
            Math.max(
                1,
                Number.parseInt(searchParams.get('limit') || '25', 10) || 25
            )
        );

        const search = searchParams.get('search')?.trim() || '';
        const status = searchParams.get('status')?.trim() || '';
        const paymentStatus =
            searchParams.get('paymentStatus')?.trim() || '';

        const query = {
            companyId: user.companyId,
        };

        if (scope === 'own') {
            query.createdBy = user._id;
        }

        if (search) {
            query.invoiceNumber = {
                $regex: search,
                $options: 'i',
            };
        }

        const allowedStatuses = [
            'draft',
            'sent',
            'cancelled',
        ];

        const allowedPaymentStatuses = [
            'unpaid',
            'partially_paid',
            'paid',
            'overdue',
        ];

        if (allowedStatuses.includes(status)) {
            query.status = status;
        }

        if (allowedPaymentStatuses.includes(paymentStatus)) {
            query.paymentStatus = paymentStatus;
        }

        const [invoices, total] = await Promise.all([
            Invoice.find(query)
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
                    'name sku price currency unit image'
                )
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),

            Invoice.countDocuments(query),
        ]);

        return NextResponse.json({
            success: true,
            invoices,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });

    } catch (error) {
        console.error('GET INVOICES ERROR:', error);

        const isAuthError = AUTH_ERRORS.includes(error.message);

        return NextResponse.json(
            {
                success: false,
                message: isAuthError
                    ? error.message
                    : 'Failed to fetch invoices',
            },
            { status: isAuthError ? 401 : 500 }
        );
    }
}

// ============================================================
// POST: CREATE INVOICE
// ============================================================

export async function POST(request) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user.companyId) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 400 }
            );
        }

        // TODO: Enable after adding invoices.create permission.
        // if (!hasPermission(user.roleId, 'invoices', 'add')) {
        //     return NextResponse.json(
        //         { success: false, message: 'Permission denied' },
        //         { status: 403 }
        //     );
        // }

        const companyId = user.companyId;
        const body = await request.json();

        const {
            quotationId = null,
            leadId,
            items,
            discountType = 'fixed',
            discountValue = 0,
            gstPercentage = 0,
            invoiceDate,
            dueDate,
            paymentTerms = '',
            notes = '',
            termsAndConditions = '',
        } = body;

        let finalLeadId = leadId;
        let quotation = null;
        let quotationItems = [];

        let finalDiscountType = discountType;
        let finalDiscountValue = 0;
        let finalDiscountAmount = 0;
        let finalGstPercentage = 0;
        let finalGstAmount = 0;
        let subtotal = 0;
        let totalAmount = 0;
        let currency = 'INR';

        // ========================================================
        // OPTION 1: CREATE FROM EXISTING QUOTATION
        // ========================================================

        if (quotationId) {
            if (!mongoose.Types.ObjectId.isValid(quotationId)) {
                return NextResponse.json(
                    { success: false, message: 'Invalid quotation ID' },
                    { status: 400 }
                );
            }

            quotation = await Quotation.findOne({
                _id: quotationId,
                companyId,
            });

            if (!quotation) {
                return NextResponse.json(
                    { success: false, message: 'Quotation not found' },
                    { status: 404 }
                );
            }

            // Prevent creating multiple invoices from the same quotation.
            const existingInvoice = await Invoice.findOne({
                companyId,
                quotationId: quotation._id,
            }).select('_id invoiceNumber');

            if (existingInvoice) {
                return NextResponse.json(
                    {
                        success: false,
                        message: `An invoice already exists for this quotation (${existingInvoice.invoiceNumber})`,
                    },
                    { status: 409 }
                );
            }

            finalLeadId = quotation.leadId;

            quotationItems = quotation.items.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                total: item.total,
            }));

            subtotal = Number(quotation.subtotal || 0);

            finalDiscountType = quotation.discountType;
            finalDiscountValue = Number(quotation.discountValue || 0);
            finalDiscountAmount = Number(quotation.discountAmount || 0);

            finalGstPercentage = Number(quotation.gstPercentage || 0);
            finalGstAmount = Number(quotation.gstAmount || 0);

            totalAmount = Number(quotation.totalAmount || 0);
            currency = quotation.currency || 'INR';
        }

        // ========================================================
        // VALIDATE LEAD
        // ========================================================

        if (
            !finalLeadId ||
            !mongoose.Types.ObjectId.isValid(finalLeadId)
        ) {
            return NextResponse.json(
                { success: false, message: 'Valid lead is required' },
                { status: 400 }
            );
        }

        const lead = await Lead.findOne({
            _id: finalLeadId,
            companyId,
        });

        if (!lead) {
            return NextResponse.json(
                { success: false, message: 'Lead not found' },
                { status: 404 }
            );
        }

        // ========================================================
        // OPTION 2: CREATE DIRECTLY
        // ========================================================

        if (!quotation) {
            if (!Array.isArray(items) || items.length === 0) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'At least one product is required',
                    },
                    { status: 400 }
                );
            }

            const productIds = [];

            for (const item of items) {
                if (
                    !item.productId ||
                    !mongoose.Types.ObjectId.isValid(item.productId)
                ) {
                    return NextResponse.json(
                        { success: false, message: 'Invalid product selected' },
                        { status: 400 }
                    );
                }

                const quantity = Number(item.quantity);

                if (!Number.isFinite(quantity) || quantity <= 0) {
                    return NextResponse.json(
                        { success: false, message: 'Invalid product quantity' },
                        { status: 400 }
                    );
                }

                productIds.push(item.productId);
            }

            const uniqueIds = [
                ...new Set(productIds.map(String)),
            ];

            if (uniqueIds.length !== productIds.length) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'A product can only be added once',
                    },
                    { status: 400 }
                );
            }

            const products = await Product.find({
                _id: { $in: uniqueIds },
                companyId,
                status: 'active',
            });

            if (products.length !== uniqueIds.length) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'One or more products are unavailable',
                    },
                    { status: 400 }
                );
            }

            const productMap = new Map(
                products.map((product) => [
                    product._id.toString(),
                    product,
                ])
            );

            const currencies = new Set(
                products.map((product) =>
                    (product.currency || 'INR').toUpperCase()
                )
            );

            if (currencies.size > 1) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'All products must use the same currency',
                    },
                    { status: 400 }
                );
            }

            currency = [...currencies][0] || 'INR';

            quotationItems = items.map((item) => {
                const product = productMap.get(
                    item.productId.toString()
                );

                const quantity = Number(item.quantity);
                const price = Number(product.price);

                if (!Number.isFinite(price) || price < 0) {
                    throw new Error(
                        `Invalid price for product: ${product.name}`
                    );
                }

                return {
                    productId: product._id,
                    quantity,
                    total: roundMoney(price * quantity),
                };
            });

            // Calculate subtotal.
            subtotal = roundMoney(
                quotationItems.reduce(
                    (sum, item) => sum + item.total,
                    0
                )
            );

            // Validate discount.
            if (!['fixed', 'percentage'].includes(discountType)) {
                return NextResponse.json(
                    { success: false, message: 'Invalid discount type' },
                    { status: 400 }
                );
            }

            const discount = Number(discountValue);
            const gst = Number(gstPercentage);

            if (
                !Number.isFinite(discount) ||
                discount < 0 ||
                (discountType === 'percentage' && discount > 100)
            ) {
                return NextResponse.json(
                    { success: false, message: 'Invalid discount value' },
                    { status: 400 }
                );
            }

            if (
                !Number.isFinite(gst) ||
                gst < 0 ||
                gst > 100
            ) {
                return NextResponse.json(
                    { success: false, message: 'Invalid GST percentage' },
                    { status: 400 }
                );
            }

            finalDiscountType = discountType;
            finalDiscountValue = discount;

            finalDiscountAmount = roundMoney(
                discountType === 'percentage'
                    ? subtotal * discount / 100
                    : Math.min(discount, subtotal)
            );

            finalGstPercentage = gst;

            const taxableAmount = roundMoney(
                subtotal - finalDiscountAmount
            );

            finalGstAmount = roundMoney(
                taxableAmount * gst / 100
            );

            totalAmount = roundMoney(
                taxableAmount + finalGstAmount
            );
        }

        // ========================================================
        // VALIDATE DATES
        // ========================================================

        const finalInvoiceDate = invoiceDate
            ? new Date(invoiceDate)
            : new Date();

        const finalDueDate = dueDate
            ? new Date(dueDate)
            : null;

        if (
            Number.isNaN(finalInvoiceDate.getTime()) ||
            (finalDueDate && Number.isNaN(finalDueDate.getTime()))
        ) {
            return NextResponse.json(
                { success: false, message: 'Invalid invoice date' },
                { status: 400 }
            );
        }

        if (finalDueDate && finalDueDate < finalInvoiceDate) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Due date cannot be before invoice date',
                },
                { status: 400 }
            );
        }

        // ========================================================
        // CREATE INVOICE
        // ========================================================

        const invoice = await Invoice.create({
            companyId,

            quotationId: quotation?._id || null,
            leadId: lead._id,

            items: quotationItems,

            subtotal,

            discountType: finalDiscountType,
            discountValue: finalDiscountValue,
            discountAmount: finalDiscountAmount,

            gstPercentage: finalGstPercentage,
            gstAmount: finalGstAmount,

            totalAmount,
            currency,

            invoiceDate: finalInvoiceDate,
            dueDate: finalDueDate,

            status: 'draft',
            paymentStatus: 'unpaid',
            paidAmount: 0,

            paymentTerms,
            notes,
            termsAndConditions,

            createdBy: user._id,
            updatedBy: user._id,
        });

        const populatedInvoice = await Invoice.findById(invoice._id)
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

        return NextResponse.json(
            {
                success: true,
                message: quotation
                    ? 'Invoice created from quotation successfully'
                    : 'Invoice created successfully',
                invoice: populatedInvoice,
            },
            { status: 201 }
        );

    } catch (error) {
        console.error('CREATE INVOICE ERROR:', error);

        const isAuthError = AUTH_ERRORS.includes(error.message);

        return NextResponse.json(
            {
                success: false,
                message: isAuthError
                    ? error.message
                    : error.message || 'Failed to create invoice',
            },
            { status: isAuthError ? 401 : 500 }
        );
    }
}
