
import { NextResponse } from 'next/server';
import { connectDB } from '@/config/db';
import Product from '@/models/product.model.js';
import { getCurrentUser } from '@/utils/auth';
import { uploadProductImage } from '@/utils/productImage';

export const runtime = 'nodejs';

export async function GET(request) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        if (!user.companyId) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 400 }
            );
        }

        const { searchParams } = new URL(request.url);

        const search = searchParams.get('search') || '';
        const status = searchParams.get('status') || '';
        const page = Math.max(1, Number(searchParams.get('page')) || 1);
        const limit = Math.min(
            100,
            Math.max(1, Number(searchParams.get('limit')) || 10)
        );

        const filter = {
            companyId: user.companyId,
        };

        if (search.trim()) {
            filter.$or = [
                { name: { $regex: search.trim(), $options: 'i' } },
                { sku: { $regex: search.trim(), $options: 'i' } },
                { description: { $regex: search.trim(), $options: 'i' } },
            ];
        }

        if (status && ['active', 'inactive'].includes(status)) {
            filter.status = status;
        }

        const [products, total] = await Promise.all([
            Product.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),

            Product.countDocuments(filter),
        ]);

        return NextResponse.json({
            success: true,
            products,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('GET PRODUCTS ERROR:', error);

        return NextResponse.json(
            { success: false, message: 'Failed to fetch products' },
            { status: 500 }
        );
    }
}

export async function POST(request) {
    let uploadedImage = null;

    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        if (!user.companyId) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 400 }
            );
        }

        const formData = await request.formData();

        const name = formData.get('name');
        const sku = formData.get('sku');
        const description = formData.get('description');
        const price = formData.get('price');
        const currency = formData.get('currency');
        const unit = formData.get('unit');
        const status = formData.get('status') || 'active';

        let specifications = [];

        try {
            specifications = JSON.parse(
                formData.get('specifications') || '[]'
            );
        } catch {
            return NextResponse.json(
                { success: false, message: 'Invalid specifications format' },
                { status: 400 }
            );
        }

        if (!name?.trim()) {
            return NextResponse.json(
                { success: false, message: 'Product name is required' },
                { status: 400 }
            );
        }

        if (
            price === null ||
            price === '' ||
            !Number.isFinite(Number(price)) ||
            Number(price) < 0
        ) {
            return NextResponse.json(
                { success: false, message: 'Enter a valid product price' },
                { status: 400 }
            );
        }

        if (!['active', 'inactive'].includes(status)) {
            return NextResponse.json(
                { success: false, message: 'Invalid product status' },
                { status: 400 }
            );
        }

        if (!Array.isArray(specifications)) {
            return NextResponse.json(
                { success: false, message: 'Invalid specifications' },
                { status: 400 }
            );
        }

        const imageFile = formData.get('image');

        if (imageFile && imageFile.size > 0) {
            uploadedImage = await uploadProductImage({
                file: imageFile,
                companyId: user.companyId.toString(),
            });
        }

        const product = await Product.create({
            companyId: user.companyId,
            name: name.trim(),
            sku: sku?.trim() || '',
            description: description?.trim() || '',

            specifications: specifications
                .filter(
                    (item) =>
                        item.label?.trim() &&
                        item.value?.trim()
                )
                .map((item) => ({
                    label: item.label.trim(),
                    value: item.value.trim(),
                })),

            image: uploadedImage || {
                url: '',
                key: '',
            },

            price: Number(price),
            currency: currency || 'INR',
            unit: unit?.trim() || 'Piece',
            status,

            createdBy: user._id,
        });

        return NextResponse.json(
            {
                success: true,
                message: 'Product created successfully',
                product,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error('CREATE PRODUCT ERROR:', error);

        // Remove uploaded image if database creation fails.
        if (uploadedImage?.key) {
            try {
                const { deleteProductImage } = await import(
                    '@/utils/productImage'
                );

                await deleteProductImage(
                    uploadedImage.key,
                    uploadedImage.key.split('/')[1]
                );
            } catch (deleteError) {
                console.error(
                    'R2 CLEANUP ERROR:',
                    deleteError
                );
            }
        }

        return NextResponse.json(
            {
                success: false,
                message: error.message || 'Failed to create product',
            },
            { status: 500 }
        );
    }
}