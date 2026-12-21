
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';

import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';

import Quotation from '@/models/quotation.model.js';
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
// GET SINGLE QUOTATION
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

        // TODO: Enable after adding quotations.access permission.
        // if (!hasPermission(user.roleId, 'quotations', 'access')) {
        //     return NextResponse.json(
        //         { success: false, message: 'Permission denied' },
        //         { status: 403 }
        //     );
        // }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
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
            return NextResponse.json(
                { success: false, message: 'Quotation not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            quotation,
        });
    } catch (error) {
        console.error('GET QUOTATION ERROR:', error);

        return NextResponse.json(
            {
                success: false,
                message: AUTH_ERRORS.includes(error.message)
                    ? error.message
                    : 'Failed to fetch quotation',
            },
            {
                status: AUTH_ERRORS.includes(error.message) ? 401 : 500,
            }
        );
    }
}

// ============================================================
// PUT UPDATE QUOTATION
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

        // TODO: Enable after adding quotations.edit permission.
        // if (!hasPermission(user.roleId, 'quotations', 'edit')) {
        //     return NextResponse.json(
        //         { success: false, message: 'Permission denied' },
        //         { status: 403 }
        //     );
        // }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: 'Invalid quotation ID' },
                { status: 400 }
            );
        }

        const quotation = await Quotation.findOne({
            _id: id,
            companyId: user.companyId,
        });

        if (!quotation) {
            return NextResponse.json(
                { success: false, message: 'Quotation not found' },
                { status: 404 }
            );
        }

        const body = await request.json();

        const {
            leadId,
            items,
            discountType = 'fixed',
            discountValue = 0,
            gstPercentage = 0,
            quotationDate,
            validUntil,
            paymentTerms = '',
            deliveryTerms = '',
            notes = '',
            termsAndConditions = '',
            status = quotation.status || 'draft',
        } = body;

        // Validate lead.
        if (
            !leadId ||
            !mongoose.Types.ObjectId.isValid(leadId)
        ) {
            return NextResponse.json(
                { success: false, message: 'Valid lead is required' },
                { status: 400 }
            );
        }

        const allowedStatuses = [
            'draft',
            'sent',
            'accepted',
            'rejected',
            'expired',
            'converted',
        ];

        if (!allowedStatuses.includes(status)) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Invalid quotation status',
                },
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

        // Validate products.
        if (!Array.isArray(items) || items.length === 0) {
            return NextResponse.json(
                { success: false, message: 'At least one product is required' },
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

        const uniqueProductIds = [...new Set(productIds.map(String))];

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

        const productMap = new Map(
            products.map((product) => [
                product._id.toString(),
                product,
            ])
        );

        // Validate currency.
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

        const currency = [...currencies][0] || 'INR';

        // Recalculate product amounts using current product prices.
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

        const subtotal = roundMoney(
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

        // Discount on subtotal.
        const discountAmount = roundMoney(
            discountType === 'percentage'
                ? subtotal * discount / 100
                : Math.min(discount, subtotal)
        );

        // GST on discounted subtotal only.
        const taxableAmount = roundMoney(
            subtotal - discountAmount
        );

        const gstAmount = roundMoney(
            taxableAmount * gst / 100
        );

        const totalAmount = roundMoney(
            taxableAmount + gstAmount
        );

        // Validate dates.
        const finalQuotationDate = quotationDate
            ? new Date(quotationDate)
            : quotation.quotationDate;

        const finalValidUntil = validUntil
            ? new Date(validUntil)
            : null;

        if (
            !finalQuotationDate ||
            Number.isNaN(finalQuotationDate.getTime()) ||
            (finalValidUntil && Number.isNaN(finalValidUntil.getTime()))
        ) {
            return NextResponse.json(
                { success: false, message: 'Invalid quotation date' },
                { status: 400 }
            );
        }

        if (
            finalValidUntil &&
            finalValidUntil < finalQuotationDate
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Valid until date cannot be before quotation date',
                },
                { status: 400 }
            );
        }

        // Update quotation. Keep quotation number and status unchanged.
        quotation.leadId = lead._id;
        quotation.status = status;
        quotation.items = quotationItems;

        quotation.subtotal = subtotal;
        quotation.discountType = discountType;
        quotation.discountValue = discount;
        quotation.discountAmount = discountAmount;

        quotation.gstPercentage = gst;
        quotation.gstAmount = gstAmount;
        quotation.totalAmount = totalAmount;

        quotation.currency = currency;

        quotation.quotationDate = finalQuotationDate;
        quotation.validUntil = finalValidUntil;

        quotation.paymentTerms = paymentTerms;
        quotation.deliveryTerms = deliveryTerms;
        quotation.notes = notes;
        quotation.termsAndConditions = termsAndConditions;

        quotation.updatedBy = user._id;

        await quotation.save();

        const updatedQuotation = await Quotation.findById(quotation._id)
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

        return NextResponse.json({
            success: true,
            message: 'Quotation updated successfully',
            quotation: updatedQuotation,
        });
    } catch (error) {
        console.error('UPDATE QUOTATION ERROR:', error);

        return NextResponse.json(
            {
                success: false,
                message: AUTH_ERRORS.includes(error.message)
                    ? error.message
                    : error.message || 'Failed to update quotation',
            },
            {
                status: AUTH_ERRORS.includes(error.message) ? 401 : 500,
            }
        );
    }
}
