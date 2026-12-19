
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';
import Quotation from '@/models/quotation.model.js';
import Product from '@/models/product.model.js';
import Lead from '@/models/leads.model.js';
import '@/models/index.js';
import { hasPermission, getPermissionScope } from '@/utils/permissions';

const roundMoney = (value) => {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
};

// Generate a separate sequential number for each company.
const generateQuotationNumber = async (companyId) => {
    let counter;

    try {
        counter = await QuotationCounter.findOneAndUpdate(
            { companyId },
            {
                $inc: { sequence: 1 },
                $setOnInsert: { companyId },
            },
            {
                new: true,
                upsert: true,
                setDefaultsOnInsert: true,
            }
        );
    } catch (error) {
        // Handle simultaneous first-time counter creation.
        if (error.code !== 11000) throw error;

        counter = await QuotationCounter.findOneAndUpdate(
            { companyId },
            { $inc: { sequence: 1 } },
            { new: true }
        );
    }

    if (!counter) {
        throw new Error('Unable to generate quotation number');
    }

    return `QT-${String(counter.sequence).padStart(4, '0')}`;
};

// ============================================================
// GET: FETCH COMPANY QUOTATIONS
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

        const canAccess = hasPermission(user.roleId, 'quotations', 'access');

        if (!canAccess) {
            return NextResponse.json(
                { success: false, message: 'Permission denied' },
                { status: 403 }
            );
        }

        const scope = getPermissionScope(user.roleId, 'quotations');

        const { searchParams } = new URL(request.url);

        const page = Math.max(
            1,
            Number.parseInt(searchParams.get('page') || '1', 10) || 1
        );

        const limit = Math.min(
            100,
            Math.max(
                1,
                Number.parseInt(searchParams.get('limit') || '10', 10) || 10
            )
        );

        const search = searchParams.get('search')?.trim() || '';
        const status = searchParams.get('status')?.trim() || '';

        const query = {
            companyId: user.companyId,
        };

        if (scope === 'own') {
            query.createdBy = user._id;
        }

        // For team scope, filter by users reporting to the current user.
        // This requires your User model to expose a reporting-manager relationship.
        // Don't use an unverified field here.

        if (search) {
            query.quotationNumber = {
                $regex: search,
                $options: 'i',
            };
        }

        const allowedStatuses = [
            'draft',
            'sent',
            'accepted',
            'rejected',
            'expired',
            'converted',
        ];

        if (status && allowedStatuses.includes(status)) {
            query.status = status;
        }

        const [quotations, total] = await Promise.all([
            Quotation.find(query)
                .populate(
                    'leadId',
                    'name companyName email phone place gstNumber'
                )
                .populate(
                    'items.productId',
                    'name sku description image price currency unit specifications'
                )
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),

            Quotation.countDocuments(query),
        ]);

        return NextResponse.json({
            success: true,
            quotations,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('GET QUOTATIONS ERROR:', error);

        if (
            error.message === 'Not authenticated' ||
            error.message === 'Invalid or expired session' ||
            error.message === 'Invalid token' ||
            error.message === 'User not found' ||
            error.message === 'User account is inactive'
        ) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: 401 }
            );
        }

        return NextResponse.json(
            { success: false, message: 'Failed to fetch quotations' },
            { status: 500 }
        );
    }
}

// ============================================================
// POST: CREATE QUOTATION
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

        const companyId = user.companyId;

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
        } = body;

        // Validate lead.
        if (!leadId || !mongoose.Types.ObjectId.isValid(leadId)) {
            return NextResponse.json(
                { success: false, message: 'Valid lead is required' },
                { status: 400 }
            );
        }

        const lead = await Lead.findOne({
            _id: leadId,
            companyId,
        });

        if (!lead) {
            return NextResponse.json(
                { success: false, message: 'Lead not found' },
                { status: 404 }
            );
        }

        // Validate quotation products.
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

        const products = await Product.find({
            _id: { $in: productIds },
            companyId,
            status: 'active',
        });

        if (products.length !== new Set(productIds.map(String)).size) {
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

        // All products must use the same currency.
        const currencies = new Set(
            products.map((product) => (product.currency || 'INR').toUpperCase())
        );

        if (currencies.size > 1) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'All products must have the same currency',
                },
                { status: 400 }
            );
        }

        const currency = [...currencies][0] || 'INR';

        // Calculate product totals using current database prices.
        const quotationItems = items.map((item) => {
            const product = productMap.get(item.productId.toString());
            const quantity = Number(item.quantity);
            const price = Number(product.price);

            if (!Number.isFinite(price) || price < 0) {
                throw new Error(`Invalid price for product: ${product.name}`);
            }

            return {
                productId: product._id,
                quantity,
                total: roundMoney(price * quantity),
            };
        });

        // Calculate subtotal.
        const subtotal = roundMoney(
            quotationItems.reduce((sum, item) => sum + item.total, 0)
        );

        // Validate discount.
        if (!['percentage', 'fixed'].includes(discountType)) {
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

        if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
            return NextResponse.json(
                { success: false, message: 'Invalid GST percentage' },
                { status: 400 }
            );
        }

        // Discount applies to the complete subtotal.
        const discountAmount = roundMoney(
            discountType === 'percentage'
                ? (subtotal * discount) / 100
                : Math.min(discount, subtotal)
        );

        // GST applies only after discount, not on individual products.
        const taxableAmount = roundMoney(subtotal - discountAmount);
        const gstAmount = roundMoney((taxableAmount * gst) / 100);

        const totalAmount = roundMoney(taxableAmount + gstAmount);

        // Validate dates.
        const finalQuotationDate = quotationDate
            ? new Date(quotationDate)
            : new Date();

        const finalValidUntil = validUntil
            ? new Date(validUntil)
            : null;

        if (
            Number.isNaN(finalQuotationDate.getTime()) ||
            (finalValidUntil && Number.isNaN(finalValidUntil.getTime()))
        ) {
            return NextResponse.json(
                { success: false, message: 'Invalid quotation date' },
                { status: 400 }
            );
        }

        // Generate the quotation number automatically.

        const quotation = await Quotation.create({
            companyId,
            leadId,
            items: quotationItems,

            subtotal,
            discountType,
            discountValue: discount,
            discountAmount,

            gstPercentage: gst,
            gstAmount,
            totalAmount,

            currency,
            quotationDate: finalQuotationDate,
            validUntil: finalValidUntil,

            paymentTerms,
            deliveryTerms,
            notes,
            termsAndConditions,

            createdBy: user._id,
            updatedBy: user._id,
        });

        const populatedQuotation = await Quotation.findById(quotation._id)
            .populate(
                'leadId',
                'name companyName email phone place gstNumber'
            )
            .populate(
                'items.productId',
                'name sku description image price currency unit specifications'
            )
            .lean();

        return NextResponse.json(
            {
                success: true,
                message: 'Quotation created successfully',
                quotation: populatedQuotation,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error('CREATE QUOTATION ERROR:', error);

        if (
            error.message === 'Not authenticated' ||
            error.message === 'Invalid or expired session' ||
            error.message === 'Invalid token' ||
            error.message === 'User not found' ||
            error.message === 'User account is inactive'
        ) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: 401 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                message: error.message || 'Failed to create quotation',
            },
            { status: 500 }
        );
    }
}
