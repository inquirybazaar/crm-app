
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';

import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';

import Invoice from '@/models/invoice.model.js';
import '@/models/index.js';
import Product from '@/models/product.model.js';
import Lead from '@/models/leads.model.js';

const roundMoney = (value) =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const AUTH_ERRORS = [
    'Not authenticated',
    'Invalid or expired session',
    'Invalid token',
    'User not found',
    'User account is inactive',
];

// ============================================================
// GET SINGLE INVOICE
// ============================================================

export async function GET(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);
        const { id } = await params;

        if (!user.companyId) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 400 }
            );
        }

        // TODO: Enable after adding invoices.access permission.
        // if (!hasPermission(user.roleId, 'invoices', 'access')) {
        //     return NextResponse.json(
        //         { success: false, message: 'Permission denied' },
        //         { status: 403 }
        //     );
        // }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: 'Invalid invoice ID' },
                { status: 400 }
            );
        }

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
            return NextResponse.json(
                { success: false, message: 'Invoice not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            invoice,
        });

    } catch (error) {
        console.error('GET SINGLE INVOICE ERROR:', error);

        const isAuthError = AUTH_ERRORS.includes(error.message);

        return NextResponse.json(
            {
                success: false,
                message: isAuthError
                    ? error.message
                    : 'Failed to fetch invoice',
            },
            { status: isAuthError ? 401 : 500 }
        );
    }
}

// ============================================================
// PUT UPDATE INVOICE
// ============================================================

export async function PUT(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);
        const { id } = await params;

        if (!user.companyId) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 400 }
            );
        }

        // TODO: Enable after adding invoices.edit permission.
        // if (!hasPermission(user.roleId, 'invoices', 'edit')) {
        //     return NextResponse.json(
        //         { success: false, message: 'Permission denied' },
        //         { status: 403 }
        //     );
        // }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: 'Invalid invoice ID' },
                { status: 400 }
            );
        }

        const invoice = await Invoice.findOne({
            _id: id,
            companyId: user.companyId,
        });

        if (!invoice) {
            return NextResponse.json(
                { success: false, message: 'Invoice not found' },
                { status: 404 }
            );
        }

        if (invoice.status === 'cancelled') {
            return NextResponse.json(
                {
                    success: false,
                    message: 'A cancelled invoice cannot be edited',
                },
                { status: 400 }
            );
        }

        const body = await request.json();

        const {
            leadId,
            items,
            status = invoice.status || 'draft',
            paymentStatus: requestedPaymentStatus = invoice.paymentStatus || 'unpaid',
            paidAmount: requestedPaidAmount = 0,
            discountType = 'fixed',
            discountValue = 0,
            gstPercentage = 0,
            invoiceDate,
            dueDate,
            paymentTerms = '',
            notes = '',
            termsAndConditions = '',
        } = body;

        const allowedStatuses = ['draft', 'sent', 'cancelled'];

        if (!allowedStatuses.includes(status)) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Invalid invoice status',
                },
                { status: 400 }
            );
        }

        const allowedPaymentStatuses = [
            'unpaid',
            'partially_paid',
            'paid',
            'overdue',
        ];

        if (!allowedPaymentStatuses.includes(requestedPaymentStatus)) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Invalid payment status',
                },
                { status: 400 }
            );
        }

        // ========================================================
        // VALIDATE LEAD
        // ========================================================
        if (!leadId || !mongoose.Types.ObjectId.isValid(leadId)) {
            return NextResponse.json(
                { success: false, message: 'Valid lead is required' },
                { status: 400 }
            );
        }

        const lead = await Lead.findOne({
            _id: leadId,
            companyId: user.companyId,
        });

        if (!lead) {
            return NextResponse.json(
                { success: false, message: 'Lead not found' },
                { status: 404 }
            );
        }

        // ========================================================
        // VALIDATE PRODUCTS
        // ========================================================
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

        const uniqueProductIds = [
            ...new Set(productIds.map(String)),
        ];

        if (uniqueProductIds.length !== productIds.length) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'A product can only be added once',
                },
                { status: 400 }
            );
        }

        const products = await Product.find({
            _id: { $in: uniqueProductIds },
            companyId: user.companyId,
        });

        if (products.length !== uniqueProductIds.length) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'One or more products are unavailable',
                },
                { status: 400 }
            );
        }

        // ========================================================
        // VALIDATE CURRENCY
        // ========================================================

        const currencies = new Set(products.map((product) => (product.currency || 'INR').toUpperCase()));

        if (currencies.size > 1) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'All products must use the same currency',
                },
                { status: 400 }
            );
        }

        const currency = [...currencies][0] || 'INR';

        const productMap = new Map(
            products.map((product) => [
                product._id.toString(),
                product,
            ])
        );

        // ========================================================
        // CALCULATE PRODUCT TOTALS
        // ========================================================

        const quotationItems = items.map((item) => {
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

        // ========================================================
        // CALCULATE SUBTOTAL
        // ========================================================

        const subtotal = roundMoney(
            quotationItems.reduce(
                (sum, item) => sum + item.total,
                0
            )
        );

        // ========================================================
        // VALIDATE DISCOUNT AND GST
        // ========================================================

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

        const discountAmount = roundMoney(
            discountType === 'percentage'
                ? subtotal * discount / 100
                : Math.min(discount, subtotal)
        );

        // GST applies after discount.
        const taxableAmount = roundMoney(
            subtotal - discountAmount
        );

        const gstAmount = roundMoney(
            taxableAmount * gst / 100
        );

        const totalAmount = roundMoney(
            taxableAmount + gstAmount
        );

        // ========================================================
        // VALIDATE DATES
        // ========================================================

        const finalInvoiceDate = invoiceDate
            ? new Date(invoiceDate)
            : invoice.invoiceDate;

        const finalDueDate = dueDate
            ? new Date(dueDate)
            : null;

        if (
            !finalInvoiceDate ||
            Number.isNaN(finalInvoiceDate.getTime()) ||
            (finalDueDate && Number.isNaN(finalDueDate.getTime()))
        ) {
            return NextResponse.json(
                { success: false, message: 'Invalid invoice date' },
                { status: 400 }
            );
        }

        if (
            finalDueDate &&
            finalDueDate < finalInvoiceDate
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Due date cannot be before invoice date',
                },
                { status: 400 }
            );
        }

        // ========================================================
        // VALIDATE AND CALCULATE PAID AMOUNT
        // ========================================================

        let paidAmount = 0;

        if (requestedPaymentStatus === 'paid') {
            // Fully paid: automatically use the invoice grand total.
            paidAmount = totalAmount;
        }

        else if (requestedPaymentStatus === 'partially_paid') {
            // Partially paid: use the amount entered by the user.
            paidAmount = Number(requestedPaidAmount);

            if (
                !Number.isFinite(paidAmount) ||
                paidAmount <= 0 ||
                paidAmount >= totalAmount
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'Paid amount must be greater than zero and less than the invoice total',
                    },
                    { status: 400 }
                );
            }

            paidAmount = roundMoney(paidAmount);
        }

        else {
            // Unpaid or overdue: no amount received.
            paidAmount = 0;
        }

        const paymentStatus = requestedPaymentStatus;

        // ========================================================
        // UPDATE INVOICE
        // ========================================================

        invoice.leadId = lead._id;
        invoice.items = quotationItems;
        invoice.status = status;
        invoice.subtotal = subtotal;

        invoice.discountType = discountType;
        invoice.discountValue = discount;
        invoice.discountAmount = discountAmount;

        invoice.gstPercentage = gst;
        invoice.gstAmount = gstAmount;

        invoice.totalAmount = totalAmount;
        invoice.currency = currency;

        invoice.invoiceDate = finalInvoiceDate;
        invoice.dueDate = finalDueDate;

        invoice.paidAmount = paidAmount;
        invoice.paymentStatus = paymentStatus;

        invoice.paymentTerms = paymentTerms;
        invoice.notes = notes;
        invoice.termsAndConditions = termsAndConditions;

        invoice.updatedBy = user._id;

        await invoice.save();

        const updatedInvoice = await Invoice.findById(invoice._id)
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

        return NextResponse.json({
            success: true,
            message: 'Invoice updated successfully',
            invoice: updatedInvoice,
        });

    } catch (error) {
        console.error('UPDATE INVOICE ERROR:', error);

        const isAuthError = AUTH_ERRORS.includes(error.message);

        return NextResponse.json(
            {
                success: false,
                message: isAuthError
                    ? error.message
                    : error.message || 'Failed to update invoice',
            },
            { status: isAuthError ? 401 : 500 }
        );
    }
}
